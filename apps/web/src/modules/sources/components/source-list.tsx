import { CheckmarkSquare02Icon, PlugSocketIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SourceView } from "@runelay/shared";
import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Checkbox } from "@/components/ui/form/checkbox";
import { useT } from "@/lib/i18n";
import { SourceBulkBar } from "./source-bulk-bar";
import { SourceCard } from "./source-card";

interface SourceListProps {
  sources: SourceView[];
}

export function SourceList({ sources }: SourceListProps) {
  const t = useT();
  const [selecting, setSelecting] = useState(false);
  const selectAllId = useId();
  const [selected, setSelected] = useState<string[]>([]);
  const chosen = selected.filter((name) => sources.some((source) => source.name === name));
  const allChosen = chosen.length === sources.length;

  const stop = () => {
    setSelecting(false);
    setSelected([]);
  };

  const toggle = (name: string, next: boolean) =>
    setSelected((current) => (next ? [...current, name] : current.filter((item) => item !== name)));

  if (sources.length === 0) {
    return (
      <EmptyState icon={PlugSocketIcon} title={t("sources.empty.title")} description={t("sources.empty.description")} />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-9 items-center gap-3 px-1">
        {selecting ? (
          <>
            <label htmlFor={selectAllId} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
              <Checkbox
                id={selectAllId}
                checked={allChosen ? true : chosen.length > 0 ? "indeterminate" : false}
                onCheckedChange={(next) => setSelected(next ? sources.map((source) => source.name) : [])}
                label={t("teams.bulk.selectAll")}
              />
              <span className="truncate text-[13px] text-muted-foreground tabular-nums">
                {chosen.length > 0 ? t.plural("teams.bulk.selected", chosen.length) : t("teams.bulk.selectAll")}
              </span>
            </label>
            <Button variant="ghost" size="sm" onClick={stop}>
              {t("common.actions.cancel")}
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setSelecting(true)}>
            <HugeiconsIcon icon={CheckmarkSquare02Icon} strokeWidth={1.6} />
            {t("teams.bulk.select")}
          </Button>
        )}
      </div>

      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {sources.map((source) => (
            <motion.li
              key={source.name}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ ...UI_SPRING, mass: 0.7 }}
              className="overflow-hidden"
            >
              <SourceCard
                source={source}
                selected={chosen.includes(source.name)}
                onSelectedChange={selecting ? (next) => toggle(source.name, next) : undefined}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {selecting && chosen.length > 0 && <SourceBulkBar key="bulk" names={chosen} onDone={stop} />}
      </AnimatePresence>
    </div>
  );
}
