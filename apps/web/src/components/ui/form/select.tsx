import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useState } from "react";
import { buttonVariants } from "@/components/ui/action/button";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { cn } from "@/lib/utils";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface SelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  label: string;
  placeholder?: string;
  variant?: "field" | "ghost" | "bare";
  leading?: ReactNode;
  align?: "start" | "center" | "end";
  disabled?: boolean;
  className?: string;
}

const TRIGGER = {
  field:
    "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md bg-muted/60 px-3 text-left text-base outline-none transition-[color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.2,0,0,1)] hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/40 dark:hover:bg-input/60",
  ghost: buttonVariants({ variant: "ghost", size: "sm" }),
  bare: "inline-flex min-w-0 items-center gap-1 outline-none transition-[filter,scale] duration-200 hover:brightness-110 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50",
};

export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
  placeholder,
  variant = "field",
  leading,
  align = "start",
  disabled = false,
  className,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <DropdownMenu
      open={open}
      onOpenChange={setOpen}
      align={align}
      className={cn(
        "max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto overscroll-contain",
        variant === "field" ? "w-(--radix-dropdown-menu-trigger-width)" : "w-60",
      )}
      trigger={
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          data-sound={variant === "field" ? "tap" : undefined}
          className={cn(TRIGGER[variant], className)}
        >
          {leading}
          <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.label ?? placeholder}</span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={14}
            strokeWidth={1.8}
            className={cn("shrink-0 transition-transform duration-200", open && "rotate-180")}
          />
        </button>
      }
    >
      {options.map((option) => (
        <DropdownMenuItem
          key={option.value}
          checked={option.value === value}
          disabled={option.disabled}
          onSelect={() => {
            if (option.value !== value) onChange(option.value);
          }}
        >
          <span className="flex min-w-0 flex-col">
            <span className="truncate">{option.label}</span>
            {option.description && (
              <span className="truncate text-[12px] font-normal text-muted-foreground">{option.description}</span>
            )}
          </span>
        </DropdownMenuItem>
      ))}
    </DropdownMenu>
  );
}
