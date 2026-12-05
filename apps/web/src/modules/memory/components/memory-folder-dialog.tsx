import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  createMemoryFolderSchema,
  MEMORY_FOLDER_COLORS,
  type MemoryFolderColor,
  type MemoryFolderView,
} from "@runelay/shared";
import { motion } from "motion/react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Dialog } from "@/components/ui/overlay/dialog";
import { translateMessage, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FOLDER_COLOR_LABEL, FOLDER_DOT_CLASS } from "@/modules/memory/constants/memory-folder.constants";
import { useMemoryFolderActions } from "@/modules/memory/hooks/use-memory-folder-actions";
import { MemoryFolderPicker } from "./memory-folder-picker";

interface MemoryFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: MemoryFolderView[];
  folder?: MemoryFolderView;
}

interface FolderDraft {
  name: string;
  color: MemoryFolderColor;
  parentId: string | null;
}

const draftOf = (folder?: MemoryFolderView): FolderDraft => ({
  name: folder?.name ?? "",
  color: folder?.color ?? "blue",
  parentId: folder?.parentId ?? null,
});

export function MemoryFolderDialog({ open, onOpenChange, folders, folder }: MemoryFolderDialogProps) {
  const t = useT();
  const { create, update } = useMemoryFolderActions();
  const [draft, setDraft] = useState(() => draftOf(folder));
  const [submitted, setSubmitted] = useState(false);
  const parsed = createMemoryFolderSchema.safeParse(draft);
  const nameIssue = submitted && !parsed.success ? parsed.error.issues[0]?.message : undefined;
  const parents = folders.filter((item) => item.parentId === null && item.id !== folder?.id);
  const hasChildren = Boolean(folder && folders.some((item) => item.parentId === folder.id));

  const close = (next: boolean) => {
    onOpenChange(next);
    if (next) return;
    setDraft(draftOf(folder));
    setSubmitted(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!parsed.success) return;
    if (folder) update.mutate({ id: folder.id, input: parsed.data });
    else create.mutate(parsed.data);
    close(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t(folder ? "memory.folders.edit" : "memory.folders.create")}
      description={t("memory.folders.dialogDescription")}
      contentClassName="sm:max-w-md"
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t("memory.folders.name")} error={nameIssue && translateMessage(nameIssue)}>
          <Input
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            placeholder={t("memory.folders.namePlaceholder")}
            maxLength={60}
            autoFocus
          />
        </Field>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[13px] font-medium">{t("memory.folders.color")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {MEMORY_FOLDER_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-pressed={draft.color === color}
                aria-label={t(FOLDER_COLOR_LABEL[color])}
                title={t(FOLDER_COLOR_LABEL[color])}
                onClick={() => setDraft({ ...draft, color })}
                className={cn(
                  "relative flex size-8 items-center justify-center rounded-full text-background outline-none transition-[scale,box-shadow] duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring/30",
                  FOLDER_DOT_CLASS[color],
                  draft.color === color && "shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--ring)]",
                )}
              >
                {draft.color === color && (
                  <motion.span
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={UI_SPRING}
                  >
                    <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.4} />
                  </motion.span>
                )}
              </button>
            ))}
          </div>
        </fieldset>
        {!hasChildren && parents.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t("memory.folders.parent")}</span>
            <MemoryFolderPicker
              folders={parents}
              value={draft.parentId}
              noneLabel={t("memory.folders.root")}
              onChange={(parentId) => setDraft({ ...draft, parentId })}
              className="w-fit"
            />
          </div>
        )}
        <div className="flex justify-end">
          <Button type="submit">{t(folder ? "memory.folders.save" : "memory.folders.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
