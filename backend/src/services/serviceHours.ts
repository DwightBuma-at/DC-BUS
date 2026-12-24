export interface ServiceStatus {
  in_service: boolean;
  active_direction: "AM" | "PM";
  service_label: string;
  next_service_label: string;
}

/**
 * DC Bus service hours: Monday to Saturday, 6:00-10:00 AM and 4:00-9:00 PM (Asia/Manila).
 * No Sunday service.
 */
export function getManilaServiceStatus(now = new Date()): ServiceStatus {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 8);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const totalMinutes = hour * 60 + minute;

  const isSunday = weekday === "Sun";
  const isAmWindow = totalMinutes >= 6 * 60 && totalMinutes < 10 * 60;
  const isPmWindow = totalMinutes >= 16 * 60 && totalMinutes < 21 * 60;

  if (!isSunday && isAmWindow) {
    return {
      in_service: true,
      active_direction: "AM",
      service_label: "AM Service (6:00–10:00 AM)",
      next_service_label: "PM service starts at 4:00 PM",
    };
  }

  if (!isSunday && isPmWindow) {
    return {
      in_service: true,
      active_direction: "PM",
      service_label: "PM Service (4:00–9:00 PM)",
      next_service_label: "AM service resumes at 6:00 AM",
    };
  }

  if (isSunday) {
    return {
      in_service: false,
      active_direction: "AM",
      service_label: "No Sunday service",
      next_service_label: "Resumes Monday at 6:00 AM",
    };
  }

  if (totalMinutes < 6 * 60) {
    return {
      in_service: false,
      active_direction: "AM",
      service_label: "Outside service hours",
      next_service_label: "AM service starts today at 6:00 AM",
    };
  }

  if (totalMinutes < 16 * 60) {
    return {
      in_service: false,
      active_direction: "PM",
      service_label: "Midday break",
      next_service_label: "PM service resumes today at 4:00 PM",
    };
  }

  const nextDay = weekday === "Sat" ? "Monday" : "tomorrow";
  return {
    in_service: false,
    active_direction: "AM",
    service_label: "Service ended for today",
    next_service_label: `Resumes ${nextDay} at 6:00 AM`,
  };
}

/** Minutes after midnight in Manila, including fractions so buses move smoothly. */
export function manilaMinuteOfDay(now = new Date()): number {
  // Manila is UTC+8 all year.
  return ((now.getTime() / 60_000 + 8 * 60) % 1440 + 1440) % 1440;
}
