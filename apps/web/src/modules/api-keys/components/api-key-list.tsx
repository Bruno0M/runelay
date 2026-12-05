import type { ApiKeyView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { ApiKeyRow } from "./api-key-row";

interface ApiKeyListProps {
  apiKeys: ApiKeyView[];
}

export function ApiKeyList({ apiKeys }: ApiKeyListProps) {
  const t = useT();

  if (apiKeys.length === 0) {
    return <div className="rounded-xl bg-card p-6 text-center text-sm text-muted-foreground">{t("apiKeys.empty")}</div>;
  }

  return (
    <ul className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {apiKeys.map((apiKey) => (
          <m.li
            key={apiKey.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ ...UI_SPRING, mass: 0.7 }}
            className="overflow-hidden"
          >
            <ApiKeyRow apiKey={apiKey} />
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
