import { TZDate } from "@date-fns/tz";

/** The rows layout's own words, in English like the rest of the card. */
const WORDS = {
  today: "Today",
  tomorrow: "Tomorrow",
  tomorrowInside: "tomorrow",
  ends: (day: string) => `Ends ${day}`,
  endsToday: "Ends today",
  until: (when: string) => `Until ${when}`,
};

const DAY_MS = 24 * 60 * 60 * 1000;

interface EventTimes {
  start: string;
  end?: string;
}

export interface WhenOptions {
  now: Date;
  language: string;
  timeZone: string;
  hour12: boolean;
}

/** Days are counted from 1970-01-01, so they compare without a time zone. */
interface EventSpan {
  allDay: boolean;
  start: number;
  end: number;
  firstDay: number;
  lastDay: number;
}

function dayOf(time: number, timeZone: string): number {
  const date = new TZDate(time, timeZone);

  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

function startOfDayNumber(day: number, timeZone: string): number {
  const date = new Date(day * DAY_MS);

  return new TZDate(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    timeZone
  ).getTime();
}

function eventSpan(event: EventTimes, timeZone: string): EventSpan {
  const end = event.end || event.start;

  if (!event.start.includes("T")) {
    // An all-day event has dates without a time zone, and its end is the day
    // after its last day.
    const firstDay = Date.parse(event.start) / DAY_MS;
    const lastDay = Math.max(firstDay, Date.parse(end) / DAY_MS - 1);

    return {
      allDay: true,
      start: startOfDayNumber(firstDay, timeZone),
      end: startOfDayNumber(lastDay + 1, timeZone),
      firstDay,
      lastDay,
    };
  }

  const startTime = Date.parse(event.start);
  const endTime = Date.parse(end);

  return {
    allDay: false,
    start: startTime,
    end: endTime,
    firstDay: dayOf(startTime, timeZone),
    // An event that ends at midnight belongs to the day before.
    lastDay: dayOf(Math.max(startTime, endTime - 1), timeZone),
  };
}

function formatDay(day: number, today: number, language: string): string {
  const daysAway = day - today;

  return new Intl.DateTimeFormat(language, {
    timeZone: "UTC",
    ...(daysAway < 7
      ? { weekday: "long" }
      : {
          day: "numeric",
          month: "short",
          year: daysAway < 365 ? undefined : "numeric",
        }),
  }).format(day * DAY_MS);
}

function formatTime(
  time: number,
  daysAway: number,
  { language, timeZone, hour12 }: WhenOptions
): string {
  const format: Intl.DateTimeFormatOptions = {
    timeZone,
    hour: hour12 ? "numeric" : "2-digit",
    minute: "2-digit",
    hourCycle: hour12 ? "h12" : "h23",
  };

  if (daysAway >= 7) {
    format.day = "numeric";
    format.month = "short";
  } else if (daysAway >= 2) {
    format.weekday = "short";
  }

  return new Intl.DateTimeFormat(language, format).format(time);
}

/**
 * The events that haven't ended: those under way first, the soonest to end on
 * top, then the coming ones by their start.
 */
export function currentEvents<T extends EventTimes>(
  events: readonly T[],
  { now, timeZone }: WhenOptions
): T[] {
  const time = now.getTime();

  return events
    .flatMap((event) => {
      const span = eventSpan(event, timeZone);

      return span.end > time ? [{ event, span }] : [];
    })
    .sort(({ span: a }, { span: b }) => {
      const aStarted = a.start <= time;
      const bStarted = b.start <= time;

      if (aStarted !== bStarted) {
        return aStarted ? -1 : 1;
      }

      return aStarted
        ? a.end - b.end || b.start - a.start
        : a.start - b.start || a.end - b.end;
    })
    .map(({ event }) => event);
}

/** When an event is, as the rows layout shows it: "Ends tomorrow", "14:00". */
export function formatWhen(event: EventTimes, options: WhenOptions): string {
  const { now, language, timeZone } = options;
  const span = eventSpan(event, timeZone);
  const today = dayOf(now.getTime(), timeZone);

  if (span.allDay) {
    if (span.firstDay > today) {
      return span.firstDay === today + 1
        ? WORDS.tomorrow
        : formatDay(span.firstDay, today, language);
    }

    if (span.lastDay > today) {
      return WORDS.ends(
        span.lastDay === today + 1
          ? WORDS.tomorrowInside
          : formatDay(span.lastDay, today, language)
      );
    }

    return span.firstDay === today ? WORDS.today : WORDS.endsToday;
  }

  if (span.start > now.getTime()) {
    const daysAway = span.firstDay - today;
    const time = formatTime(span.start, daysAway, options);

    return daysAway === 1 ? `${WORDS.tomorrow} ${time}` : time;
  }

  const daysAway = span.lastDay - today;
  const midnight = dayOf(span.end, timeZone) !== span.lastDay;

  // Midnight at the end of a later day is named by the day that it starts.
  const endDaysAway = midnight && daysAway > 0 ? daysAway + 1 : daysAway;
  const time = formatTime(span.end, endDaysAway, options);

  return WORDS.until(
    endDaysAway === 1 ? `${WORDS.tomorrowInside} ${time}` : time
  );
}
