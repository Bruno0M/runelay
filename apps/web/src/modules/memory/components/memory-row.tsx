import { ArrowLeft02Icon, ArrowRight01Icon, PinIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MemoryFolderView, MemoryListItemView } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { MaskedName } from "@/components/ui/display/masked-name";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Checkbox } from "@/components/ui/form/checkbox";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PrivateBadge } from "@/modules/teams/components/private-badge";
import { MemoryFolderChip } from "./memory-folder-chip";
import { MemoryTypePill } from "./memory-type-pill";

interface MemoryRowProps {
  memory: MemoryListItemView;
  folder?: MemoryFolderView;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

export function MemoryRow({ memory, folder, selected = false, onSelectedChange }: MemoryRowProps) {
  const t = useT();

  return (
    <div
      className={cn(
        "flex items-center rounded-xl transition-colors duration-200 hover:bg-muted/50",
        selected && "bg-muted/60",
      )}
    >
      <AnimatePresence initial={false}>
        {onSelectedChange && (
          <motion.span
            key="select"
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: "auto" }}
            exit={{ opacity: 0, width: 0 }}
            transition={UI_SPRING}
            className="flex shrink-0 items-center overflow-hidden pl-3"
          >
            <Checkbox
              checked={selected}
              onCheckedChange={onSelectedChange}
              label={t("memory.folders.selectMemory", { name: memory.name })}
            />
          </motion.span>
        )}
      </AnimatePresence>
      <Link
        to="/memory/$slug"
        params={{ slug: memory.slug }}
        onClick={(event) => {
          if (!onSelectedChange) return;
          event.preventDefault();
          onSelectedChange(!selected);
        }}
        className="flex min-h-16 min-w-0 flex-1 flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            {memory.pinned && (
              <HugeiconsIcon icon={PinIcon} size={13} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
            )}
            <MaskedName value={memory.name} className="text-[13px] font-semibold" />
            <MemoryTypePill type={memory.type} />
            {folder && <MemoryFolderChip folder={folder} />}
            {memory.visibility === "private" && <PrivateBadge />}
          </span>
          <span className="line-clamp-1 text-[12px] text-muted-foreground">
            {memory.description || <MaskedName value={memory.slug} />}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-[12px] text-muted-foreground tabular-nums">
          <span className="flex items-center gap-1" title={t("memory.row.outgoing")}>
            <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={1.8} />
            {memory.linkCount}
          </span>
          <span className="flex items-center gap-1" title={t("memory.row.incoming")}>
            <HugeiconsIcon icon={ArrowLeft02Icon} size={13} strokeWidth={1.8} />
            {memory.backlinkCount}
          </span>
          <span className="min-w-20 text-right">{formatDate(memory.updatedAt)}</span>
        </div>
      </Link>
    </div>
  );
}
