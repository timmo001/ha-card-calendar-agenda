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
  const form: CalendarAgendaCardFormData = {};

  for (const [key, value] of Object.entries(config)) {
    if (key !== "entities") {
      form[key] = value;
    } else if (config.entities) {
      form.entities = calendarIds(config);
    }
  }

  form.layout ??= "list";

  if (config.entities) {
    form.icons = calendarIcons(config);
  }

  return form;
}

/** Keeps what the form didn't change, and the order of the keys, as written. */
export function formToConfig(
  form: CalendarAgendaCardFormData,
  previous: CalendarAgendaCardConfig
): CalendarAgendaCardConfig {
  const { entities, icons, layout } = form;

  const written = new Map(
    (previous.entities ?? []).map((calendar) => [
      calendarId(calendar),
      calendar,
    ])
  );

  const config: CalendarAgendaCardConfig = {};

  for (const [key, value] of Object.entries(form)) {
    if (key === "icons") {
      continue;
    }

    if (key === "layout") {
      if (layout && (layout !== "list" || previous.layout)) {
        config.layout = layout;
      }
    } else if (key === "entities") {
      config.entities = entities?.map((entity) => {
        const old = written.get(entity) ?? entity;
        const icon = icons?.[entity] || undefined;

        if (icon === (calendarIcon(old) || undefined)) {
          return old;
        }

        return icon ? { entity, icon } : entity;
      });
    } else {
      config[key] = value;
    }
  }

  return config;
}
