import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

export type SheetSnap = "peek" | "half" | "full";

const ORDER: SheetSnap[] = ["peek", "half", "full"];
const HANDLE_PX = 28;
const FLICK_PX_PER_MS = 0.5;
const SHEET_ID = "map-sheet";

interface BottomSheetProps {
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  /** Reports how much of the map the sheet covers, for camera padding. */
  onCover: (px: number) => void;
  children: ReactNode;
}

function heightFor(snap: SheetSnap, available: number): number {
  if (snap === "peek") return Math.min(150, available);
  return Math.round(available * (snap === "half" ? 0.5 : 0.94));
}

export function BottomSheet({ snap, onSnapChange, onCover, children }: BottomSheetProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const drag = useRef<{ startY: number; startHeight: number; height: number; lastY: number; lastT: number; velocity: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [available, setAvailable] = useState(0);
  const full = heightFor("full", available);
  const height = heightFor(snap, available);

  useLayoutEffect(() => {
    const parent = sheetRef.current?.parentElement;
    if (!parent) return;
    const measure = () => setAvailable(parent.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (available) onCover(heightFor(snap === "full" ? "half" : snap, available));
  }, [snap, available, onCover]);

  const onPointerDown = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    suppressClick.current = false;
    drag.current = { startY: e.clientY, startHeight: height, height, lastY: e.clientY, lastT: e.timeStamp, velocity: 0, moved: false };
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    const sheet = sheetRef.current;
    if (!d || !sheet) return;
    if (!d.moved && Math.abs(e.clientY - d.startY) < 5) return;
    d.moved = true;
    d.velocity = (d.lastY - e.clientY) / Math.max(1, e.timeStamp - d.lastT);
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    d.height = Math.min(full, Math.max(HANDLE_PX, d.startHeight + d.startY - e.clientY));
    sheet.style.transition = "none";
    sheet.style.transform = `translateY(${full - d.height}px)`;
  };

  const onPointerUp = () => {
    const d = drag.current;
    const sheet = sheetRef.current;
    drag.current = null;
    if (!d?.moved || !sheet) return;
    suppressClick.current = true;

    let target: SheetSnap;
    if (Math.abs(d.velocity) > FLICK_PX_PER_MS) {
      const beyond = ORDER.filter((s) =>
        d.velocity > 0 ? heightFor(s, available) > d.height : heightFor(s, available) < d.height
      );
      target = (d.velocity > 0 ? beyond[0] : beyond[beyond.length - 1]) ?? (d.velocity > 0 ? "full" : "peek");
    } else {
      target = ORDER.reduce((a, b) =>
        Math.abs(heightFor(b, available) - d.height) < Math.abs(heightFor(a, available) - d.height) ? b : a
      );
    }
    sheet.style.transition = "";
    // Set directly too: if the snap is unchanged React will not re-render.
    sheet.style.transform = `translateY(${full - heightFor(target, available)}px)`;
    onSnapChange(target);
  };

  const onClick = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    onSnapChange(snap === "half" ? "full" : "half");
  };

  const open = snap !== "peek";
  const toggleLabel = open ? "Close panel" : "Open panel";
  const ToggleIcon = open ? ChevronDown : ChevronUp;

  return (
    <section
      ref={sheetRef}
      id={SHEET_ID}
      aria-label="Routes and buses"
      className="absolute inset-x-0 bottom-0 z-20 rounded-t-3xl bg-paper shadow-float transition-transform duration-300 ease-out-soft"
      style={{ height: full, transform: `translateY(${full - height}px)` }}
    >
      {/* Sits on the left, clear of the map credits. */}
      <button
        type="button"
        aria-label={toggleLabel}
        aria-expanded={open}
        aria-controls={SHEET_ID}
        title={toggleLabel}
        onClick={() => onSnapChange(open ? "peek" : "half")}
        className="absolute bottom-full left-6 z-10 flex h-9 w-16 items-center justify-center rounded-t-2xl bg-paper text-brand shadow-[0_-4px_12px_rgb(16_35_63_/_0.12)] transition-colors hover:bg-sky"
      >
        <ToggleIcon className="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={snap === "full" ? "Shrink panel" : "Expand panel"}
        aria-expanded={snap !== "peek"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClick}
        // Reaches a little above the sheet, so a thumb finds it easily.
        className="relative flex w-full touch-none items-center justify-center before:absolute before:inset-x-0 before:-top-3 before:h-3"
        style={{ height: HANDLE_PX }}
      >
        <span className="h-1.5 w-11 rounded-full bg-[#c5d5ee]" />
      </button>
      <div className="overflow-hidden" style={{ height: Math.max(0, height - HANDLE_PX) }}>
        {children}
      </div>
    </section>
  );
}
