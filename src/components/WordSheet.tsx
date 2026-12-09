"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import s from "./reader.module.css";

export type SheetMode = "closed" | "peek" | "full";

/** How much of the sheet shows in the peek state (px). */
const PEEK = 430;

function offsetFor(mode: SheetMode, h: number): number {
  if (mode === "full") return 0;
  if (mode === "peek") return Math.max(0, h - PEEK);
  return h + 24;
}

function transformFor(mode: SheetMode): string {
  if (mode === "full") return "translateY(0)";
  if (mode === "peek") return `translateY(max(0px, calc(100% - ${PEEK}px)))`;
  return "translateY(calc(100% + 24px))";
}

interface Props {
  mode: SheetMode;
  onMode: (m: SheetMode) => void;
  head: ReactNode;
  children: ReactNode;
}

/**
 * Bottom sheet with three snap points. Drag the head (or tap the handle) to move
 * between peek and full; drag down from peek to dismiss.
 */
export default function WordSheet({ mode, onMode, head, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ y0: number; off0: number; moved: number } | null>(null);
  const [dragY, setDragY] = useState<number | null>(null);

  function onDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const btn = (e.target as HTMLElement).closest("button");
    if (btn && !btn.dataset.handle) return; // let buttons in the head work normally
    const h = ref.current?.offsetHeight ?? 0;
    drag.current = { y0: e.clientY, off0: offsetFor(mode, h), moved: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y0;
    d.moved = Math.max(d.moved, Math.abs(dy));
    if (d.moved < 4) return;
    const h = ref.current?.offsetHeight ?? 0;
    setDragY(Math.max(-16, Math.min(h + 24, d.off0 + dy)));
  }

  function onUp() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (d.moved < 4) {
      setDragY(null);
      onMode(mode === "full" ? "peek" : "full");
      return;
    }
    const dy = (dragY ?? d.off0) - d.off0;
    let next: SheetMode;
    if (mode === "full") next = dy > 380 ? "closed" : dy > 60 ? "peek" : "full";
    else next = dy < -50 ? "full" : dy > 90 ? "closed" : "peek";
    setDragY(null);
    onMode(next);
  }

  const closed = mode === "closed" && dragY === null;

  return (
    <>
      {mode === "full" && dragY === null && (
        <button type="button" className={s.scrim} aria-label="Collapse details" onClick={() => onMode("peek")} />
      )}
      <section
        ref={ref}
        aria-label="Word details"
        aria-hidden={closed}
        inert={closed}
        className={`${s.sheet} ${dragY !== null ? s.dragging : ""}`}
        style={{ transform: dragY !== null ? `translateY(${dragY}px)` : transformFor(mode) }}
      >
        <div
          className={s.sheetHead}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <button
            type="button"
            data-handle="1"
            className={s.handle}
            aria-label={mode === "full" ? "Collapse details" : "Expand details"}
            aria-expanded={mode === "full"}
            onClick={(e) => {
              // Pointer taps are handled in onUp; this covers keyboard activation.
              if (e.detail === 0) onMode(mode === "full" ? "peek" : "full");
            }}
          >
            <span />
          </button>
          {head}
        </div>
        <div className={`${s.sheetBody} ${mode === "full" ? s.scrollable : ""}`}>{children}</div>
      </section>
    </>
  );
}
