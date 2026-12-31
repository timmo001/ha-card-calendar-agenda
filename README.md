# 📅 Calendar Agenda Card

A custom Home Assistant card for displaying calendar events in a simple agenda view.

> [!WARNING]
> This card is experimental, breaking changes may occur.

| List (the default)                                                                  | Rows                                                                                     |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| ![Bullets, each with the start, the name and the length of an event](docs/list.png) | ![Rows, each with a calendar's icon, the name of an event and when it is](docs/rows.png) |

<!-- ha-marketplace:exclude-start -->

## Installation

### Marketplace (Recommended)

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=timmo001&repository=ha-card-calendar-agenda&category=plugin)

1. Open the repository in the Marketplace with the button above, or add `https://github.com/timmo001/ha-card-calendar-agenda` as a custom repository of the type **Dashboard**
2. Select **Install**
3. Reload your browser

The Marketplace adds the dashboard resource for you.

### Manual

1. Download `calendar-agenda-card.js` from the [latest release](https://github.com/timmo001/ha-card-calendar-agenda/releases/latest)
2. Put it in the `www` folder of your configuration
3. Add `/local/calendar-agenda-card.js` as a dashboard resource of the type **JavaScript module**

<!-- ha-marketplace:exclude-end -->

## Usage

Add the card to your dashboard using the Lovelace UI editor or YAML:

```yaml
type: custom:calendar-agenda-card
```

For a row per event, with an icon for each calendar:

```yaml
type: custom:calendar-agenda-card
layout: rows
date_range: today
entities:
  - entity: calendar.family
    icon: mdi:home-heart
  - entity: calendar.holidays
    icon: mdi:party-popper
  - calendar.work
```

### Options

All of them are in the visual editor.

| Option                 | Default | Description                                                                                  |
| ---------------------- | ------- | -------------------------------------------------------------------------------------------- |
| `title`                | None    | Title shown at the top of the card                                                           |
| `entities`             | None    | The calendars to show, each an entity ID, or `entity` with an optional `icon`                |
| `date_range`           | `today` | `today`, `today_tomorrow`, `next_3_days`, `tomorrow`, `week` (7 days) or `this_week`         |
| `layout`               | `list`  | `list` for bullets, or `rows` for an icon, the name and when it is                           |
| `bullet_type`          | `disc`  | `disc`, `circle`, `square`, `none`, `decimal` or `dash`, in the `list` layout                |
| `horizontal_alignment` | `left`  | `left`, `center` or `right`                                                                  |
| `vertical_alignment`   | `top`   | `top`, `center` or `bottom`                                                                  |
| `card_opacity`         | `100`   | Opacity of the card's background and border, from 0 to 100                                   |
| `hide_when_empty`      | `false` | Hide the card when there are no events                                                       |
| `dedupe_events`        | `false` | Show events with the same title and start once, from the calendar that's first in `entities` |

The icons are shown in the `rows` layout. A calendar without an `icon` uses its entity's own.

Rows show events under way first, the soonest to end on top, then the coming ones. Times and days follow the language, time format and time zone in your Home Assistant profile. The words Today, Tomorrow, Ends and Until are in English for now.
