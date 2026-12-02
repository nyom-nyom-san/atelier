import {
  ArrowCounterClockwiseIcon,
  CheckCircleIcon,
} from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "../utils/cn";

export type UndoInteraction = "keyboard" | "pointer";

type UndoNoticeProps = {
  className?: string;
  duration?: number;
  message?: string;
  onExpire: () => void;
  onUndo: (input: UndoInteraction) => void;
};

export function UndoNotice({
  className,
  duration = 5000,
  message = "Card deleted",
  onExpire,
  onUndo,
}: UndoNoticeProps) {
  const [isCounting, setIsCounting] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  // Always call the latest onExpire without restarting the timer when the parent re-renders
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setIsCounting(true);
    });
    const timer = window.setTimeout(() => onExpireRef.current(), duration);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [duration]);

  return (
    <div
      aria-live="polite"
      className={cn(
        "flex min-h-9 items-center justify-between gap-3 rounded-xl border border-[rgba(248,250,252,0.12)] bg-[#11131b] p-1 pl-3",
        className,
      )}
      role="status"
    >
      <div className="flex min-w-0 items-center gap-2">
        <CheckCircleIcon
          aria-hidden="true"
          className="shrink-0 text-[#38bdf8]"
          size={16}
          weight="fill"
        />
        <p className="truncate font-medium text-[#f8fafc] text-xs">
          {message}
        </p>
      </div>

      <button
        className="relative isolate flex h-7 min-w-20 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[rgba(248,250,252,0.12)] bg-[#090a0f] px-2.5 font-medium text-[#9aa0b0] text-xs outline-none transition-transform duration-150 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:ring-[#38bdf8] active:scale-[0.97]"
        onClick={(event) => {
          onUndo(event.detail === 0 ? "keyboard" : "pointer");
        }}
        type="button"
      >
        <span className="flex items-center gap-1.5">
          <ArrowCounterClockwiseIcon
            aria-hidden="true"
            size={13}
            weight="bold"
          />
          Undo
        </span>
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center gap-1.5 bg-[#38bdf8] px-2.5 text-[#090a0f]"
          style={{
            clipPath: isCounting ? "inset(0 100% 0 0)" : "inset(0 0 0 0)",
            transitionDuration: shouldReduceMotion ? "0ms" : `${duration}ms`,
            transitionProperty: "clip-path",
            transitionTimingFunction: "linear",
          }}
        >
          <ArrowCounterClockwiseIcon
            aria-hidden="true"
            size={13}
            weight="bold"
          />
          Undo
        </span>
      </button>
    </div>
  );
}
