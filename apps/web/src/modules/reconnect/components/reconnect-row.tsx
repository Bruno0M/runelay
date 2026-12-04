import { Loading03Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SourceView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { RECONNECT_ROW_LABEL, type ReconnectRowState } from "@/modules/reconnect/constants/reconnect.constants";

interface ReconnectRowProps {
  source: SourceView;
  state: ReconnectRowState;
}

export function ReconnectRow({ source, state }: ReconnectRowProps) {
  const t = useT();
  const done = state === "connected";
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl bg-card px-4 py-3 shadow-xs transition-opacity duration-200",
        (state === "skipped" || state === "queued") && "opacity-60",
      )}
    >
      <ConnectorIcon name={source.name} icon={source.icon} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold">{source.name}</span>
        <AnimatePresence mode="popLayout" initial={false}>
          <m.span
            key={state}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={UI_SPRING}
            className={cn("truncate text-xs", done ? "text-success" : "text-muted-foreground")}
          >
            {t(RECONNECT_ROW_LABEL[state])}
          </m.span>
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {done && (
          <m.span
            key="done"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...UI_SPRING, mass: 0.7 }}
            className="flex size-7 items-center justify-center rounded-full bg-success/12 text-success"
          >
            <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} />
          </m.span>
        )}
        {state === "waiting" && (
          <m.span key="waiting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <HugeiconsIcon
              icon={Loading03Icon}
              size={16}
              className="animate-spin text-muted-foreground motion-reduce:animate-none"
            />
          </m.span>
        )}
      </AnimatePresence>
    </div>
  );
}
