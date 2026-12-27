import { ChevronLeft, ChevronRight } from "lucide-react";

interface PanelToggleProps {
  open: boolean;
  /** Id of the panel this button opens and closes. */
  controls: string;
  /** Distance from the left edge of the map, in px. */
  left: number;
  onToggle: () => void;
}

/** The tab on the side of the panel that slides it out of the way of the map. */
export function PanelToggle({ open, controls, left, onToggle }: PanelToggleProps) {
  const label = open ? "Close panel" : "Open panel";
  const Icon = open ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={open}
      aria-controls={controls}
      title={label}
      className="absolute left-0 top-1/2 z-10 -mt-8 flex h-16 w-8 items-center justify-center rounded-r-2xl bg-paper text-brand shadow-float transition-[translate,background-color] duration-300 ease-out-soft hover:bg-sky"
      style={{ translate: `${left}px 0` }}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
