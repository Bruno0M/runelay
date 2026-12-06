import type { ApiKeyView, SecretView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { SecretRow } from "./secret-row";

interface SecretListProps {
  secrets: SecretView[];
  apiKeys: ApiKeyView[];
}

export function SecretList({ secrets, apiKeys }: SecretListProps) {
  const t = useT();

  if (secrets.length === 0) {
    return <div className="rounded-xl bg-card p-6 text-center text-sm text-muted-foreground">{t("secrets.empty")}</div>;
  }

  return (
    <ul className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {secrets.map((secret) => (
          <m.li
            key={secret.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ ...UI_SPRING, mass: 0.7 }}
            className="overflow-hidden"
          >
            <SecretRow secret={secret} apiKeys={apiKeys} />
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
