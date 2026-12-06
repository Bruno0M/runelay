import { type ApiKeyView, createSecretSchema, type SecretView, updateSecretSchema } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Checkbox } from "@/components/ui/form/checkbox";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { createSecret, secretsQuery, updateSecret } from "@/modules/secrets/api/secrets.api";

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
  const [apiKeyIds, setApiKeyIds] = useState<string[]>(secret?.apiKeyIds ?? []);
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

  const toggleKey = (id: string, checked: boolean) =>
    setApiKeyIds((current) => (checked ? [...current, id] : current.filter((each) => each !== id)));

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
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-medium">{t("secrets.form.keys")}</span>
        {apiKeys.length === 0 ? (
          <span className="text-xs text-muted-foreground">{t("secrets.form.noKeys")}</span>
        ) : (
          <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-lg bg-muted/40 p-2">
            {apiKeys.map((apiKey) => {
              const label = apiKey.name ?? t("secrets.form.unnamedKey");
              const checkboxId = `secret-key-${apiKey.id}`;
              return (
                <li key={apiKey.id} className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
                  <Checkbox
                    id={checkboxId}
                    checked={apiKeyIds.includes(apiKey.id)}
                    onCheckedChange={(checked) => toggleKey(apiKey.id, checked)}
                    label={label}
                  />
                  <label htmlFor={checkboxId} className="flex min-w-0 flex-1 cursor-pointer items-baseline gap-2">
                    <span className="truncate text-sm">{label}</span>
                    <code className="font-mono text-xs text-muted-foreground">{apiKey.start}…</code>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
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
