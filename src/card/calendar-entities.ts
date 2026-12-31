import type {
  CalendarAgendaCardConfig,
  CalendarEntityConfig,
} from "./calendar-agenda-card-config";

/** The config as the editor's form shows it, with the icons apart. */
export interface CalendarAgendaCardFormData extends Omit<
  CalendarAgendaCardConfig,
  "entities"
> {
  entities?: string[];
  icons?: Record<string, string | undefined>;
}

export function calendarId(calendar: string | CalendarEntityConfig): string {
  return calendar instanceof Object ? calendar.entity : calendar;
}

function calendarIcon(
  calendar: string | CalendarEntityConfig
): string | undefined {
  return calendar instanceof Object ? calendar.icon : undefined;
}

export function calendarIds(config?: CalendarAgendaCardConfig): string[] {
  return (config?.entities ?? []).map(calendarId);
}

export function calendarIcons(
  config?: CalendarAgendaCardConfig
): Record<string, string | undefined> {
  return Object.fromEntries(
    (config?.entities ?? []).map((calendar) => [
      calendarId(calendar),
      calendarIcon(calendar),
    ])
  );
}

export function configToForm(
  config: CalendarAgendaCardConfig
): CalendarAgendaCardFormData {
  return {
    ...config,
    layout: config.layout ?? "list",
    entities: config.entities && calendarIds(config),
    ...(config.entities && { icons: calendarIcons(config) }),
  };
}

/** Keeps what the form didn't change, and the order of the keys, as written. */
export function formToConfig(
  form: CalendarAgendaCardFormData,
  previous: CalendarAgendaCardConfig
): CalendarAgendaCardConfig {
  const { icons, ...rest } = form;

  const written = new Map(
    (previous.entities ?? []).map((calendar) => [
      calendarId(calendar),
      calendar,
    ])
  );

  // Writing to a key that's already there keeps its place.
  const config: CalendarAgendaCardConfig = rest;

  if (!form.layout || (form.layout === "list" && !previous.layout)) {
    delete config.layout;
  }

  if (form.entities) {
    config.entities = form.entities.map((entity) => {
      const old = written.get(entity) ?? entity;
      const icon = icons?.[entity] || undefined;

      if (icon === (calendarIcon(old) || undefined)) {
        return old;
      }

      return icon ? { entity, icon } : entity;
    });
  } else {
    delete config.entities;
  }

  return config;
}
