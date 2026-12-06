import { type ApiKeyView, createSecretSchema, type SecretView, updateSecretSchema } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { createSecret, secretsQuery, updateSecret } from "@/modules/secrets/api/secrets.api";
import { ApiKeyPicker, type PickedApiKey } from "./api-key-picker";

interface SecretFormProps {
  secret?: SecretView;
  apiKeys: ApiKeyView[];
  onDone: () => void;
}

export function SecretForm({ secret, apiKeys, onDone }: SecretFormProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [name, setName] = useState(secret?.name ?? "");
  const [value, setValue] = useState("");
  const [pickedKeys, setPickedKeys] = useState<PickedApiKey[]>(() =>
    (secret?.apiKeyIds ?? []).map((id) => ({ id, name: apiKeys.find((apiKey) => apiKey.id === id)?.name ?? null })),
  );
  const apiKeyIds = pickedKeys.map(({ id }) => id);
  const renamed = secret && name.trim() !== secret.name ? { name: name.trim() } : {};
  const changes = { apiKeyIds, ...renamed, ...(value ? { value } : {}) };
  const valid = secret
    ? updateSecretSchema.safeParse(changes).success
    : createSecretSchema.safeParse({ name, value, apiKeyIds }).success;

  const save = useMutation({
    mutationFn: () =>
      secret ? updateSecret(secret.id, changes) : createSecret({ name: name.trim(), value, apiKeyIds }),
    onSuccess: (saved) => {
      queryClient.setQueryData(secretsQuery.queryKey, (secrets = []) =>
        [...secrets.filter(({ id }) => id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast(translate(secret ? "secrets.form.saved" : "secrets.form.created"));
      onDone();
    },
    onError: (error) => toast(translateError(error), "error"),
  });

  const toggleKey = (apiKey: PickedApiKey, checked: boolean) =>
    setPickedKeys((current) => [...current.filter(({ id }) => id !== apiKey.id), ...(checked ? [apiKey] : [])]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) save.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t("secrets.form.name")} hint={secret ? t("secrets.form.renameHint") : t("secrets.form.nameHint")}>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("secrets.form.namePlaceholder")}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          spellCheck={false}
          autoFocus={!secret}
        />
      </Field>
      <Field label={secret ? t("secrets.form.newValue") : t("secrets.form.value")} hint={t("secrets.form.valueHint")}>
        <Input
          type="password"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete="new-password"
          spellCheck={false}
          autoFocus={Boolean(secret)}
        />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium">{t("secrets.form.keys")}</span>
        <ApiKeyPicker value={pickedKeys} onToggle={toggleKey} />
        <span className="text-xs text-muted-foreground">{t("secrets.form.keysHint")}</span>
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending} disabled={!valid}>
          {t("secrets.form.submit")}
        </Button>
      </div>
    </form>
  );
}
