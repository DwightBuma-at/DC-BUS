import { BusFront, Clock, Eye, WifiOff, X } from "lucide-react";
import { formatMinuteOfDay } from "@/utils/time";

interface ServiceBannerProps {
  reconnecting: boolean;
  inService: boolean;
  running: number;
  /** Clock time shown while previewing. */
  previewMinute: number | null;
  startsAt: number;
  onTogglePreview: () => void;
}

/** One pill over the map that says whether buses are out, and lets riders preview when they are not. */
export function ServiceBanner(props: ServiceBannerProps) {
  const pill = "flex h-12 items-center gap-2 whitespace-nowrap rounded-full bg-white pl-4 font-bold shadow-float snug:pl-3";

  if (props.reconnecting) {
    return (
      <p role="status" className={`${pill} pr-5`}>
        <WifiOff className="size-5 text-brand" aria-hidden="true" />
        Reconnecting…
      </p>
    );
  }
  if (props.previewMinute !== null) {
    return (
      <div className={`${pill} pr-1`}>
        <Eye className="size-5 text-brand snug:hidden" aria-hidden="true" />
        <span className="tabular-nums">Preview {formatMinuteOfDay(props.previewMinute)}</span>
        <button type="button" aria-label="Stop preview" onClick={props.onTogglePreview} className="flex size-10 items-center justify-center rounded-full text-ink-soft hover:bg-sky hover:text-ink">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
    );
  }
  if (!props.inService) {
    return (
      <div className={`${pill} pr-1`}>
        <Clock className="size-5 text-brand max-[359px]:hidden" aria-hidden="true" />
        <span>
          <span className="snug:sr-only">Starts </span>
          {formatMinuteOfDay(props.startsAt)}
        </span>
        <button type="button" onClick={props.onTogglePreview} className="ml-1 flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-white transition-colors hover:bg-brand-deep max-[359px]:px-3 snug:px-3">
          <Eye className="size-4.5 max-[359px]:hidden snug:hidden" aria-hidden="true" />
          Preview
        </button>
      </div>
    );
  }
  return (
    <p role="status" className={`${pill} pr-5`}>
      <BusFront className="size-5 text-live" aria-hidden="true" />
      {props.running} {props.running === 1 ? "bus" : "buses"}
    </p>
  );
}
