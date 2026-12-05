import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { UI_REDUCED_MOTION, UI_SPRING } from "./spring";

interface AnimatedCountProps {
  value: number;
  className?: string;
}

export function AnimatedCount({ value, className }: AnimatedCountProps) {
  const still = useReducedMotion();
  const [previous, setPrevious] = useState(value);
  const [direction, setDirection] = useState(1);
  if (value !== previous) {
    setDirection(value > previous ? 1 : -1);
    setPrevious(value);
  }
  const offset = still ? 0 : direction * 8;

  return (
    <span className={cn("relative inline-flex overflow-hidden tabular-nums", className)}>
      <AnimatePresence initial={false} mode="popLayout" custom={offset}>
        <motion.span
          key={value}
          custom={offset}
          variants={{
            enter: (shift: number) => ({ y: shift, opacity: 0, filter: still ? "none" : "blur(2px)" }),
            center: { y: 0, opacity: 1, filter: "blur(0px)" },
            exit: (shift: number) => ({ y: -shift, opacity: 0, filter: still ? "none" : "blur(2px)" }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={still ? UI_REDUCED_MOTION : UI_SPRING}
          className="inline-block"
        >
          {formatNumber(value)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
