"use client";

import { useEffect, useRef } from "react";

/**
 * Text that plays the template's letter hover: on hover of the nearest link or button,
 * each letter slides out to the right and back in from the left, one after another.
 */
const EASE = "cubic-bezier(0.33, 1, 0.68, 1)";
const SPLIT = 0.4; // point in the timeline where a letter jumps from right back to left

export function playLetterSwap(root: Element, duration = 0.7, stagger = 0.03, spread = 0.35) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const letters = Array.from(root.querySelectorAll<HTMLElement>("[data-ls-ch]"));
  if (!letters.length || typeof letters[0].animate !== "function") return;
  // Don't restart while a pass is still running; it would look jittery.
  if (letters.some((l) => l.getAnimations?.().some((a) => a.playState === "running"))) return;
  const n = letters.length;
  const step = n > 1 ? Math.min(stagger, spread / (n - 1)) * 1000 : 0;
  letters.forEach((el, i) => {
    el.animate(
      [
        { transform: "translateX(0)", easing: EASE, offset: 0 },
        { transform: "translateX(105%)", offset: SPLIT },
        { transform: "translateX(-105%)", easing: EASE, offset: SPLIT },
        { transform: "translateX(0)", offset: 1 },
      ],
      { duration: duration * 1000, delay: i * step, fill: "none" },
    );
  });
}

type Props = {
  text: string;
  className?: string;
  /** Element that triggers the effect. Defaults to the closest link or button. */
  triggerSelector?: string;
};

export function LetterSwap({ text, className, triggerSelector = "a,button" }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const trigger = (el.closest(triggerSelector) as HTMLElement | null) ?? el;
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || e.pointerType === "pen") playLetterSwap(el);
    };
    const onFocus = () => playLetterSwap(el);
    trigger.addEventListener("pointerenter", onEnter);
    trigger.addEventListener("focus", onFocus);
    return () => {
      trigger.removeEventListener("pointerenter", onEnter);
      trigger.removeEventListener("focus", onFocus);
    };
  }, [triggerSelector]);

  const chars = Array.from(text);
  return (
    <span ref={ref} className={className} style={{ position: "relative", whiteSpace: "nowrap" }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {chars.map((ch, i) => (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top" }}>
            <span data-ls-ch="" style={{ display: "inline-block" }}>
              {ch === " " ? " " : ch}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
