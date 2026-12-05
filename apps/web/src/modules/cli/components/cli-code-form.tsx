import { approveCliAuthSchema, type CliAuthRequestView } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { m } from "motion/react";
import { type FormEvent, useState } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Input } from "@/components/ui/form/input";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { findCliAuthRequest } from "@/modules/cli/api/cli-auth.api";

interface CliCodeFormProps {
  onFound: (request: CliAuthRequestView) => void;
}

export function CliCodeForm({ onFound }: CliCodeFormProps) {
  const t = useT();
  const [code, setCode] = useState("");
  const parsed = approveCliAuthSchema.shape.code.safeParse(code);
  const lookup = useMutation({
    mutationFn: findCliAuthRequest,
    onSuccess: onFound,
    onError: (error) => toast(translateError(error), "error"),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (parsed.success) lookup.mutate(parsed.data);
  };

  return (
    <m.form
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
      transition={UI_SPRING}
      onSubmit={submit}
      className="flex w-full flex-col gap-6"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-xl bg-app-icon shadow-lg">
          <LogoMark className="size-8" entrance />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">{t("cli.authorize.title")}</h1>
          <p className="text-[13px] text-muted-foreground">{t("cli.authorize.typeCode")}</p>
        </div>
      </div>
      <Input
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase())}
        placeholder="ABCD-EFGH"
        aria-label={t("cli.authorize.codeLabel")}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={9}
        autoFocus
        className="h-12 text-center font-mono text-2xl font-semibold tracking-[0.14em] tabular-nums md:text-2xl"
      />
      <Button size="lg" type="submit" disabled={!parsed.success} loading={lookup.isPending}>
        {t("cli.authorize.continue")}
      </Button>
    </m.form>
  );
}
