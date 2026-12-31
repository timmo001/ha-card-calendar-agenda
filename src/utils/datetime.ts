import type { HomeAssistant } from "../ha";
import { TimeZone } from "../ha/data/translation";
import type { WhenOptions } from "./event-when";

function useAmPm({ language, time_format }: HomeAssistant["locale"]): boolean {
  if (time_format === "12" || time_format === "24") {
    return time_format === "12";
  }

  // No language uses the browser's own setting, which is what system means.
  return (
    new Intl.DateTimeFormat(time_format === "language" ? language : undefined, {
      hour: "numeric",
    }).resolvedOptions().hour12 === true
  );
}

/** The user's language, time zone and 12 or 24 hour setting, for an event. */
export function whenOptions(hass: HomeAssistant, now: Date): WhenOptions {
  return {
    now,
    language: hass.locale.language || "en",
    timeZone:
      hass.locale.time_zone === TimeZone.server
        ? hass.config.time_zone
        : Intl.DateTimeFormat().resolvedOptions().timeZone,
    hour12: useAmPm(hass.locale),
  };
}

export function isToday(date: Date): boolean {
  const today = new Date();

  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

export function formatDateTime(
  date: Date,
  locale: string,
  timeOnly: boolean
): string {
  if (timeOnly) {
    return new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDuration(startStr: string, endStr: string): string {
  const start = new Date(startStr);
  const end = new Date(endStr);
  const durationMs = end.getTime() - start.getTime();
  const durationMinutes = Math.floor(durationMs / 60000);

  if (durationMinutes < 120) {
    return `${durationMinutes} min`;
  }

  const durationHours = Math.floor(durationMinutes / 60);

  if (durationHours === 24) {
    return "All day";
  }

  if (durationHours < 24) {
    return `${durationHours} ${durationHours === 1 ? "hour" : "hours"}`;
  }

  const durationDays = Math.floor(durationHours / 24);

  return `${durationDays} ${durationDays === 1 ? "day" : "days"}`;
}
