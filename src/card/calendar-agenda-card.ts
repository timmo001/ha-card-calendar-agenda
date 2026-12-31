import { css, CSSResultGroup, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import { assert } from "superstruct";
import { isAfter } from "date-fns";
import {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardEditor,
  CalendarEvent,
  fetchCalendarEvents,
  supportsCalendarEventSubscription,
  subscribeCalendarEvents,
  normalizeSubscriptionEventData,
} from "../ha";
import { BaseElement } from "../utils/base-element";
import { cardStyle } from "../utils/card-styles";
import { registerCustomCard } from "../utils/custom-cards";
import { getDateRange } from "../utils/date-range";
import {
  isToday,
  formatDateTime,
  formatDuration,
  whenOptions,
} from "../utils/datetime";
import { currentEvents, formatWhen } from "../utils/event-when";
import {
  CARD_DESCRIPTION,
  CARD_NAME_FRIENDLY,
  CARD_EDITOR_NAME,
  CARD_NAME,
} from "./const";
import {
  CalendarAgendaCardConfig,
  calendarAgendaCardConfigStruct,
} from "./calendar-agenda-card-config";
import { calendarIcons, calendarIds } from "./calendar-entities";

registerCustomCard({
  type: CARD_NAME,
  name: CARD_NAME_FRIENDLY,
  description: CARD_DESCRIPTION,
  getEntitySuggestion: (_hass, entityId) => {
    if (entityId.split(".")[0] !== "calendar") {
      return null;
    }

    return {
      config: {
        type: `custom:${CARD_NAME}`,
        entities: [entityId],
      },
    };
  },
});

@customElement(CARD_NAME)
export class CalendarAgendaCard extends BaseElement implements LovelaceCard {
  public static async getConfigElement(): Promise<LovelaceCardEditor> {
    await import("./calendar-agenda-card-editor");

    return document.createElement(CARD_EDITOR_NAME);
  }

  private get _cardOpacity(): number {
    return (
      this._config?.card_opacity ?? (this._config?.hide_background ? 0 : 100)
    );
  }

  public setConfig(config: CalendarAgendaCardConfig): void {
    assert(config, calendarAgendaCardConfigStruct);
    this._config = config;
    this._scheduleFetch();
  }

  connectedCallback(): void {
    super.connectedCallback();

    // Keeps "Today" and "Until 13:00" right when no entity changes state
    clearInterval(this._clockInterval);
    this._clockInterval = window.setInterval(() => this.requestUpdate(), 60000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();

    clearInterval(this._clockInterval);
    this._clockInterval = undefined;

    if (this._fetchTimeout) {
      clearTimeout(this._fetchTimeout);
    }

    void this._unsubscribeCalendarEvents();
    this._lastSubscriptionKey = undefined;
  }

  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _config?: CalendarAgendaCardConfig;

  @state() private _events?: CalendarEvent[];

  private _clockInterval?: number;
  private _fetchTimeout?: number;
  private _lastEntityIds?: string[];

  /** Unsubscribe promises from `calendar/event/subscribe` (HA 2026.5+). */
  private _calendarUnsubs: Promise<() => Promise<void>>[] = [];

  private _eventsByCalendar: Record<string, CalendarEvent[]> = {};

  private _lastSubscriptionKey?: string;

  public static async getStubConfig(): Promise<CalendarAgendaCardConfig> {
    return { type: `custom:${CARD_NAME}`, title: "Agenda" };
  }

  public getCardSize(): number {
    return 3;
  }

  public getGridOptions(): any {
    return {
      columns: 12,
      rows: 3,
      min_columns: 5,
      min_rows: 2,
    };
  }

  protected updated(changedProps: Map<string, any>): void {
    super.updated(changedProps);

    if (changedProps.has("hass") || changedProps.has("_config")) {
      this._scheduleFetch();
    }
  }

  private _scheduleFetch(): void {
    if (this._fetchTimeout) {
      clearTimeout(this._fetchTimeout);
    }

    this._fetchTimeout = window.setTimeout(() => {
      void this._syncCalendarData();
    }, 200); // Debounce by 200ms
  }

  private async _unsubscribeCalendarEvents(): Promise<void> {
    const pending = this._calendarUnsubs;
    this._calendarUnsubs = [];

    for (const promise of pending) {
      try {
        const unsub = await promise;
        await unsub();
      } catch {
        // Subscription may already be closed.
      }
    }
  }

  private _computeSubscriptionKey(): string {
    const entityIds = calendarIds(this._config);
    const dr = this._config?.date_range || "today";
    const now = new Date();
    const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

    return JSON.stringify({
      e: [...entityIds].sort(),
      dr,
      dayKey,
    });
  }

  private _mergeSubscriptionEvents(): void {
    const entityIds = calendarIds(this._config);
    const merged: CalendarEvent[] = [];

    for (const id of entityIds) {
      const list = this._eventsByCalendar[id];

      if (list) {
        merged.push(...list);
      }
    }

    this._events = merged;
  }

  private async _syncCalendarSubscriptions(): Promise<void> {
    if (!this.hass || !this._config) {
      return;
    }

    const entityIds = calendarIds(this._config);
    const key = this._computeSubscriptionKey();

    if (key === this._lastSubscriptionKey && this._calendarUnsubs.length > 0) {
      return;
    }

    this._lastSubscriptionKey = key;

    await this._unsubscribeCalendarEvents();
    this._eventsByCalendar = {};

    if (entityIds.length === 0) {
      this._events = [];

      return;
    }

    const { start, end } = getDateRange(
      this._config.date_range || "today",
      this.hass
    );

    for (const entity_id of entityIds) {
      const cal = { entity_id };

      const unsubPromise = subscribeCalendarEvents(
        this.hass,
        entity_id,
        start,
        end,
        (update) => {
          const raw = update.events ?? [];

          const normalized = raw
            .map((ev) => normalizeSubscriptionEventData(ev, cal))
            .filter((ev) => ev !== null);

          this._eventsByCalendar[entity_id] = normalized;
          this._mergeSubscriptionEvents();
        }
      );

      this._calendarUnsubs.push(unsubPromise);

      try {
        await unsubPromise;
      } catch (err) {
        console.error(`Calendar subscription failed for ${entity_id}:`, err);
      }
    }

    this._mergeSubscriptionEvents();
  }

  private async _syncCalendarData(): Promise<void> {
    if (!this.hass || !this._config) {
      return;
    }

    if (supportsCalendarEventSubscription(this.hass)) {
      await this._syncCalendarSubscriptions();

      return;
    }

    await this._fetchEventsRest();
  }

  /** REST path for Home Assistant before 2026.5 (no websocket event subscription). */
  private async _fetchEventsRest(): Promise<void> {
    if (!this.hass || !this._config) {
      return;
    }

    const entityIds = calendarIds(this._config);

    // Only fetch if entities changed or first time
    if (
      this._lastEntityIds &&
      JSON.stringify([...this._lastEntityIds].sort()) ===
        JSON.stringify([...entityIds].sort())
    ) {
      return;
    }

    this._lastEntityIds = entityIds;

    if (entityIds.length === 0) {
      this._events = [];

      return;
    }

    const { start, end } = getDateRange(
      this._config.date_range || "today",
      this.hass
    );

    try {
      const { events } = await fetchCalendarEvents(
        this.hass,
        start,
        end,
        entityIds.map((entity_id) => ({ entity_id }))
      );

      this._events = events;
    } catch (err) {
      console.error("Error fetching calendar events:", err);
      this._events = [];
    }
  }

  private _deduplicateEvents(events: CalendarEvent[]): CalendarEvent[] {
    if (!this._config?.dedupe_events || !this._config?.entities) {
      return events;
    }

    const seen = new Map<string, CalendarEvent>();
    const entityPriority = calendarIds(this._config);

    // Build priority map: lower index = higher priority
    const priorityMap = new Map<string, number>();
    entityPriority.forEach((entityId, index) => {
      priorityMap.set(entityId, index);
    });

    for (const event of events) {
      // Create unique key: title + start time (case-sensitive)
      const key = `${event.title}|${event.start}`;

      const existingEvent = seen.get(key);

      if (!existingEvent) {
        // First occurrence of this event
        seen.set(key, event);
      } else {
        // Duplicate found - keep the one from higher priority calendar
        const existingPriority =
          priorityMap.get(existingEvent.calendar) ?? Infinity;

        const newPriority = priorityMap.get(event.calendar) ?? Infinity;

        if (newPriority < existingPriority) {
          // New event has higher priority (earlier in config)
          seen.set(key, event);
        }
        // Otherwise keep existing event
      }
    }

    return Array.from(seen.values());
  }

  protected render() {
    if (!this._config || !this.hass) {
      return nothing;
    }

    const now = new Date();
    const rows = this._config.layout === "rows";

    let sortedEvents = rows
      ? currentEvents(this._events ?? [], whenOptions(this.hass, now))
      : [...(this._events ?? [])]
          .filter((event) => isAfter(new Date(event.end || event.start), now))
          .sort(
            (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
          );

    // Apply deduplication if enabled
    if (this._config?.dedupe_events) {
      sortedEvents = this._deduplicateEvents(sortedEvents);
    }

    // Hide card when empty if option is enabled
    if (
      this._config.hide_when_empty === true &&
      this._events !== undefined &&
      sortedEvents.length === 0
    ) {
      return nothing;
    }

    return html`<ha-card
      style=${styleMap({ "--card-opacity": `${this._cardOpacity}%` })}
      class=${classMap({
        "hide-background": this._cardOpacity === 0,
        translucent: this._cardOpacity < 100,
        rows,
        "horizontal-center": this._config.horizontal_alignment === "center",
        "horizontal-right": this._config.horizontal_alignment === "right",
        "vertical-center": this._config.vertical_alignment === "center",
        "vertical-bottom": this._config.vertical_alignment === "bottom",
        "bullet-circle": this._config.bullet_type === "circle",
        "bullet-square": this._config.bullet_type === "square",
        "bullet-none": this._config.bullet_type === "none",
        "bullet-decimal": this._config.bullet_type === "decimal",
        "bullet-dash": this._config.bullet_type === "dash",
      })}
    >
      ${
        this._config.title !== undefined
          ? html`<div class="card-header">${this._config.title}</div>`
          : nothing
      }
      <div class="card-content">
        <ul role=${rows ? "list" : nothing}>
          ${
            !this._config.entities
              ? html`<li>No calendar selected</li>`
              : this._events === undefined
                ? html`<li>Loading events...</li>`
                : sortedEvents.length === 0
                  ? html`<li>No events</li>`
                  : rows
                    ? this._renderRows(sortedEvents, now)
                    : sortedEvents.map((event) => {
                        const startDate = new Date(event.start);
                        const showTimeOnly = isToday(startDate);

                        const dateTime = formatDateTime(
                          startDate,
                          this.hass.locale.language || "en",
                          showTimeOnly
                        );

                        const duration = formatDuration(
                          event.start,
                          event.end ?? event.start
                        );

                        return html`<li>
                          [${dateTime}] ${event.title} (${duration})
                        </li>`;
                      })
          }
        </ul>
      </div>
    </ha-card>`;
  }

  private _renderRows(events: CalendarEvent[], now: Date) {
    const icons = calendarIcons(this._config);
    const options = whenOptions(this.hass, now);

    return events.map((event) => {
      const calendar = this.hass.states[event.calendar];

      return html`<li class="event">
        <ha-state-icon
          aria-hidden="true"
          .hass=${this.hass}
          .stateObj=${calendar}
          .icon=${icons[event.calendar] || (calendar ? undefined : "mdi:calendar")}
        ></ha-state-icon>
        <span class="name" title=${event.title}>${event.title}</span>
        <span class="when">${formatWhen(event, options)}</span>
      </li>`;
    });
  }

  static get styles(): CSSResultGroup {
    return [
      super.styles,
      cardStyle,
      css`
        ha-card {
          height: 100%;
          display: flex;
          flex-direction: column;
        }
        ha-card.translucent {
          background: color-mix(
            in srgb,
            var(--ha-card-background, var(--card-background-color, white))
              var(--card-opacity),
            transparent
          );
          border-color: color-mix(
            in srgb,
            var(--ha-card-border-color, var(--divider-color, #e0e0e0))
              var(--card-opacity),
            transparent
          );
          box-shadow: none;
        }

        .card-header {
          padding-bottom: 0;
        }

        ha-card.hide-background .card-header {
          padding: 0 0 var(--ha-space-1);
          line-height: var(--ha-line-height-normal);
        }

        .card-content {
          padding: var(--ha-space-2) var(--ha-space-4);
          flex: 1;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
        }

        ha-card.horizontal-center {
          text-align: center;
        }
        ha-card.horizontal-right {
          text-align: right;
        }

        ha-card.vertical-center .card-content > ul {
          margin-block: auto;
        }
        ha-card.vertical-bottom .card-content > ul {
          margin-block-start: auto;
        }
        ha-card.hide-background .card-content {
          padding: var(--ha-space-1) 0;
        }

        ul {
          list-style: inside;
          margin: 0;
          padding-inline-start: var(--ha-space-6);
        }

        ha-card.bullet-circle ul {
          list-style-type: circle;
        }
        ha-card.bullet-square ul {
          list-style-type: square;
        }
        ha-card.bullet-none ul {
          list-style-type: none;
          padding-inline-start: 0;
        }
        ha-card.bullet-decimal ul {
          list-style-type: decimal;
        }
        ha-card.bullet-dash ul {
          list-style-type: "- ";
        }

        li {
          padding: 0;
        }

        ha-card.rows .card-content {
          padding-block: var(--ha-space-3);
        }
        ha-card.rows.hide-background .card-content {
          padding-block: var(--ha-space-1);
        }
        ha-card.rows ul {
          list-style: none;
          padding-inline-start: 0;
        }
        ha-card.rows li {
          padding-block: var(--ha-space-1);
          line-height: 18px;
        }

        .event {
          display: flex;
          align-items: center;
          gap: var(--ha-space-3);
        }
        ha-card.horizontal-center .event {
          justify-content: center;
        }
        ha-card.horizontal-right .event {
          justify-content: flex-end;
        }
        .event ha-state-icon {
          --mdc-icon-size: 18px;
          display: flex;
          flex: none;
          width: 18px;
          color: var(--secondary-text-color);
        }
        .event .name {
          flex: 1;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: var(--primary-text-color);
        }
        ha-card.horizontal-center .event .name,
        ha-card.horizontal-right .event .name {
          flex: 0 1 auto;
        }
        .event .when {
          flex: none;
          color: var(--secondary-text-color);
          white-space: nowrap;
        }
      `,
    ];
  }
}

console.log("%c 📅 Calendar Agenda Card", "color: #007bff; font-weight: bold");
