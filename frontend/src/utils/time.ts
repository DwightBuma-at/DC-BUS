import { DISPLAY_TIMEZONE } from "@/constants/davao";

export function formatManilaTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: DISPLAY_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatManilaDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: DISPLAY_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export const formatManilaDateTime = formatManilaDate;

export function formatRelativeAge(iso: string | null | undefined, nowMs = Date.now()): string {
  if (!iso) return "No updates yet";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "Unknown";
  const sec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (sec < 5) return "Updated just now";
  if (sec < 60) return `Updated ${sec} sec ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `Updated ${min} min ago`;
  const hr = Math.floor(min / 60);
  return `Updated ${hr} hr ago`;
}

/** Minutes after midnight in Manila, which is UTC+8 all year. */
export function manilaMinuteOfDay(nowMs = Date.now()): number {
  return (((nowMs / 60_000 + 8 * 60) % 1440) + 1440) % 1440;
}

/** 972 -> "4:12 PM" */
export function formatMinuteOfDay(minute: number): string {
  const total = Math.round(minute) % 1440;
  const hour = Math.floor(total / 60);
  return `${hour % 12 || 12}:${String(total % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
