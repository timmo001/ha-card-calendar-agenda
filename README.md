# 📅 Calendar Agenda Card

A custom Home Assistant card for displaying calendar events in a simple agenda view.

> [!WARNING]
> This card is experimental, breaking changes may occur.

<img width="1481" height="1385" alt="image" src="https://github.com/user-attachments/assets/7c502632-7059-40df-a0f2-6e5240a9fc10" />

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
