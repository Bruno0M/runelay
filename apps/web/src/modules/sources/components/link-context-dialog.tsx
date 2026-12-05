import { Brain02Icon, MagicWand01Icon } from "@hugeicons/core-free-icons";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Checkbox } from "@/components/ui/form/checkbox";
import { SearchField } from "@/components/ui/form/search-field";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { memoriesQuery } from "@/modules/memory/api/memories.api";
import { skillsQuery } from "@/modules/skills/api/skills.api";
import { type ContextMode, useBulkSourceActions } from "@/modules/sources/hooks/use-bulk-source-actions";

type ContextTab = "memories" | "skills";

interface PickItem {
  slug: string;
  name: string;
}

const PLACEHOLDERS = [0, 1, 2, 3];

const toggleSlug = (slug: string) => (current: string[]) =>
  current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug];

interface LinkContextDialogProps {
  names: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLinked?: () => void;
}

export function LinkContextDialog({ names, open, onOpenChange, onLinked }: LinkContextDialogProps) {
  const t = useT();
  const { context } = useBulkSourceActions();
  const checkboxId = useId();
  const [mode, setMode] = useState<ContextMode>("add");
  const [tab, setTab] = useState<ContextTab>("memories");
  const [query, setQuery] = useState("");
  const [memories, setMemories] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const picked = memories.length + skills.length;

  const memoryList = useInfiniteQuery({
    ...memoriesQuery({ query }),
    enabled: open && tab === "memories",
    placeholderData: keepPreviousData,
  });
  const skillList = useInfiniteQuery({
    ...skillsQuery(query),
    enabled: open && tab === "skills",
    placeholderData: keepPreviousData,
  });
  const list = tab === "memories" ? memoryList : skillList;
  const items: PickItem[] =
    tab === "memories"
      ? (memoryList.data?.pages.flatMap((page) => page.items) ?? [])
      : (skillList.data?.pages.flatMap((page) => page.items) ?? []);
  const selected = tab === "memories" ? memories : skills;

  const close = (next: boolean) => {
    onOpenChange(next);
    if (next) return;
    setMode("add");
    setTab("memories");
    setQuery("");
    setMemories([]);
    setSkills([]);
  };

  const submit = () => {
    context.mutate({ names, memories, skills, mode });
    close(false);
    onLinked?.();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t("teams.context.link")}
      description={t.plural("teams.context.dialogDescription", names.length)}
      contentClassName="sm:max-w-lg"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] text-muted-foreground tabular-nums">
            {t.plural("teams.context.picked", picked)}
          </span>
          <Button onClick={submit} disabled={picked === 0 && mode !== "replace"}>
            {t("teams.context.submit")}
          </Button>
        </div>
      }
    >
      <SegmentedControl
        fullWidth
        label={t("teams.context.mode")}
        value={mode}
        onChange={setMode}
        options={[
          { value: "add", label: t("teams.context.modes.add") },
          { value: "replace", label: t("teams.context.modes.replace") },
          { value: "remove", label: t("teams.context.modes.remove") },
        ]}
      />
      <div className="flex flex-col gap-2">
        <SegmentedControl
          label={t("teams.context.source")}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setQuery("");
          }}
          options={[
            { value: "memories", label: t("teams.context.memories"), icon: Brain02Icon },
            { value: "skills", label: t("teams.context.skills"), icon: MagicWand01Icon },
          ]}
        />
        <SearchField
          key={tab}
          value={query}
          onSearch={setQuery}
          placeholder={t(tab === "memories" ? "teams.context.searchMemories" : "teams.context.searchSkills")}
        />
      </div>
      <div
        className={cn(
          "-mx-2 flex max-h-72 min-h-40 flex-col overflow-y-auto overscroll-contain transition-opacity duration-200",
          list.isPlaceholderData && "opacity-60",
        )}
      >
        {list.isPending ? (
          <div className="flex flex-col gap-1.5 px-2" aria-busy="true">
            {PLACEHOLDERS.map((item) => (
              <Skeleton key={item} className="h-10 rounded-lg bg-muted/60" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">{t("teams.context.nothingFound")}</p>
        ) : (
          <ul className="flex flex-col">
            {items.map(({ slug, name }) => (
              <li key={slug}>
                <label
                  htmlFor={`${checkboxId}-${slug}`}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors duration-200 hover:bg-muted/50 sm:min-h-10"
                >
                  <Checkbox
                    id={`${checkboxId}-${slug}`}
                    checked={selected.includes(slug)}
                    onCheckedChange={() => (tab === "memories" ? setMemories : setSkills)(toggleSlug(slug))}
                    label={name}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13px] font-medium">{name}</span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground">{slug}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <LoadMoreSentinel
          active={Boolean(list.hasNextPage)}
          busy={list.isFetchingNextPage}
          onReach={() => list.fetchNextPage()}
        />
      </div>
    </Dialog>
  );
}
