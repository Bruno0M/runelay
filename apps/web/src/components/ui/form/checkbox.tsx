import { MinusSignIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "motion/react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { UI_SPRING } from "@/components/ui/display/spring";
import { cn } from "@/lib/utils";

interface CheckboxProps {
  id?: string;
  checked: boolean | "indeterminate";
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({ id, checked, onCheckedChange, label, disabled = false, className }: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      data-sound="toggle"
      id={id}
      checked={checked}
      onCheckedChange={(next) => onCheckedChange(next === true)}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "relative flex size-[18px] shrink-0 items-center justify-center rounded-[5px] bg-foreground/10 text-primary-foreground outline-none transition-colors duration-200",
        "after:absolute after:-inset-2.5 after:content-['']",
        "data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary",
        "focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
    >
      <CheckboxPrimitive.Indicator asChild>
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={UI_SPRING}
          className="flex items-center justify-center"
        >
          <HugeiconsIcon icon={checked === "indeterminate" ? MinusSignIcon : Tick02Icon} size={13} strokeWidth={2.4} />
        </motion.span>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
