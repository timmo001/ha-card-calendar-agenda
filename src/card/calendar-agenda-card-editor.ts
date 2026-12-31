import { html, LitElement, nothing, css, PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { assert } from "superstruct";
import { configElementStyle, HomeAssistant } from "../ha";
import { CARD_EDITOR_NAME, CARD_NAME } from "./const";
import { HaFormSchema } from "../utils/form/ha-form";
import {
  CalendarAgendaCardConfig,
  calendarAgendaCardConfigStruct,
} from "./calendar-agenda-card-config";
import {
  calendarIds,
  CalendarAgendaCardFormData,
  configToForm,
  formToConfig,
} from "./calendar-entities";

declare global {
  interface HTMLElementTagNameMap {
    [CARD_EDITOR_NAME]: CalendarAgendaCardEditor;
  }
}

const BULLET_SCHEMA: HaFormSchema = {
  name: "bullet_type",
  selector: {
    select: {
      mode: "dropdown",
      options: [
        { value: "disc", label: "Disc" },
        { value: "circle", label: "Circle" },
        { value: "square", label: "Square" },
        { value: "none", label: "None" },
        { value: "decimal", label: "Numbered" },
        { value: "dash", label: "Dash" },
      ],
    },
  },
};

/** An icon picker for each calendar, showing the entity's own icon until set. */
const iconsSchema = (
  hass: HomeAssistant,
  calendars: string[]
): HaFormSchema => ({
  name: "icons",
  type: "grid",
  schema: calendars.map((entity) => ({
    name: entity,
    selector: {
      icon: {
        placeholder:
          hass.entities?.[entity]?.icon ??
          hass.states[entity]?.attributes.icon ??
          "mdi:calendar",
      },
    },
  })),
});

@customElement(CARD_EDITOR_NAME)
export class CalendarAgendaCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: CalendarAgendaCardConfig;

  /** Kept between renders, so a state change doesn't redraw the form. */
  private _data?: CalendarAgendaCardFormData;

  private _schema?: readonly HaFormSchema[];

  private _buildSchema = (
    layoutSchema: HaFormSchema
  ): readonly HaFormSchema[] => [
    {
      name: "title",
      selector: {
        text: {},
      },
    },
    {
      name: "entities",
      selector: {
        entity: {
          filter: {
            domain: "calendar",
          },
          multiple: true,
        },
      },
    },
    {
      name: "date_range",
      selector: {
        select: {
          options: [
            { value: "today", label: "Today" },
            { value: "today_tomorrow", label: "Today & Tomorrow" },
            { value: "next_3_days", label: "Next 3 Days" },
            { value: "tomorrow", label: "Tomorrow" },
            { value: "week", label: "Week (7 Days)" },
            { value: "this_week", label: "This Week" },
          ],
        },
      },
    },
    {
      name: "layout",
      selector: {
        select: {
          mode: "dropdown",
          options: [
            { value: "list", label: "List" },
            { value: "rows", label: "Rows" },
          ],
        },
      },
    },
    layoutSchema,
    {
      name: "",
      type: "grid",
      column_min_width: "100px",
      schema: [
        {
          name: "horizontal_alignment",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "left", label: "Left" },
                { value: "center", label: "Centre" },
                { value: "right", label: "Right" },
              ],
            },
          },
        },
        {
          name: "vertical_alignment",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "top", label: "Top" },
                { value: "center", label: "Centre" },
                { value: "bottom", label: "Bottom" },
              ],
            },
          },
        },
      ],
    },
    {
      name: "card_opacity",
      default: 100,
      selector: {
        number: {
          min: 0,
          max: 100,
          step: 1,
          mode: "slider",
          unit_of_measurement: "%",
        },
      },
    },
    {
      name: "hide_when_empty",
      selector: {
        boolean: {},
      },
    },
    {
      name: "dedupe_events",
      selector: {
        boolean: {},
      },
    },
  ];

  public setConfig(config: CalendarAgendaCardConfig): void {
    assert(config, calendarAgendaCardConfigStruct);

    if (config.hide_background !== undefined) {
      const { hide_background, ...rest } = config;
      config = {
        ...rest,
        card_opacity: rest.card_opacity ?? (hide_background ? 0 : 100),
      };
    }

    this._config = config;
  }

  protected willUpdate(changedProps: PropertyValues): void {
    const firstHass = changedProps.has("hass") && !changedProps.get("hass");

    if (
      !this.hass ||
      !this._config ||
      !(changedProps.has("_config") || firstHass)
    ) {
      return;
    }

    this._data = configToForm(this._config);
    this._schema = this._buildSchema(
      this._config.layout === "rows"
        ? iconsSchema(this.hass, calendarIds(this._config))
        : BULLET_SCHEMA
    );
  }

  protected render() {
    if (!this.hass || !this._config) {
      return nothing;
    }

    return html`
      <ha-form
        .hass=${this.hass}
        .data=${this._data}
        .schema=${this._schema}
        .computeLabel=${this._computeLabelCallback}
        .computeHelper=${this._computeHelperCallback}
        @value-changed=${this._valueChanged}
      ></ha-form>
    `;
  }

  private _valueChanged = (
    ev: CustomEvent<{ value: CalendarAgendaCardFormData }>
  ): void => {
    if (!this._config) {
      return;
    }

    const config: CalendarAgendaCardConfig = {
      ...formToConfig(ev.detail.value, this._config),
      type: `custom:${CARD_NAME}`,
    };

    this.dispatchEvent(
      new CustomEvent("config-changed", { detail: { config } })
    );
  };

  private _computeHelperCallback = (
    schema: HaFormSchema
  ): string | undefined => {
    switch (schema.name) {
      case "title":
        return "Title shown at the top of the card";
      case "entities":
        return "The calendar entities to display";
      case "date_range":
        return "Which days to show events for";
      case "layout":
        return "How each event is shown";
      case "bullet_type":
        return "Marker shown before each event";
      case "horizontal_alignment":
        return "Align the title and events horizontally";
      case "vertical_alignment":
        return "Align events within the available card height";
      case "card_opacity":
        return "Opacity of the card background and border";
      case "hide_when_empty":
        return "Hide the entire card when there are no events";
      case "dedupe_events":
        return "Remove duplicate events with identical titles and start times";
      default:
        return undefined;
    }
  };

  private _computeLabelCallback = (schema: HaFormSchema) => {
    switch (schema.name) {
      case "title":
        return "Title";
      case "entities":
        return "Calendar Entities";
      case "date_range":
        return "Date Range";
      case "layout":
        return "Layout";
      case "bullet_type":
        return "Bullet Type";
      case "horizontal_alignment":
        return "Horizontal Alignment";
      case "vertical_alignment":
        return "Vertical Alignment";
      case "card_opacity":
        return "Card Opacity";
      case "hide_when_empty":
        return "Hide When Empty";
      case "dedupe_events":
        return "Deduplicate Events";
      default:
        return this._calendarName(schema.name);
    }
  };

  /** Each icon picker is named by its calendar's entity ID. */
  private _calendarName(entity: string): string | undefined {
    if (!entity.startsWith("calendar.")) {
      return undefined;
    }

    const name = this.hass?.states[entity]?.attributes.friendly_name;

    return `${name ?? entity} Icon`;
  }

  static get styles() {
    return [
      configElementStyle,
      css`
        ha-form {
          display: block;
          margin-bottom: 24px;
        }
      `,
    ];
  }
}
