import assert from "node:assert/strict";
import { test } from "node:test";
import { configToForm, formToConfig } from "../src/card/calendar-entities.ts";

const old = {
  type: "custom:calendar-agenda-card",
  entities: ["calendar.one", "calendar.two"],
  bullet_type: "dash",
};

test("the editor leaves an old config as it was written", () => {
  assert.deepEqual(formToConfig(configToForm(old), old), old);
  assert.deepEqual(
    formToConfig({ ...configToForm(old), title: "Agenda" }, old),
    { ...old, title: "Agenda" }
  );
});

test("icons survive the list layout and other calendars being changed", () => {
  const config = {
    ...old,
    layout: "rows",
    entities: ["calendar.one", { entity: "calendar.two", icon: "mdi:tree" }],
  };

  const form = configToForm(config);

  assert.deepEqual(
    formToConfig(
      { ...form, layout: "list", entities: ["calendar.two", "calendar.new"] },
      config
    ).entities,
    [{ entity: "calendar.two", icon: "mdi:tree" }, "calendar.new"]
  );
  assert.deepEqual(
    formToConfig(
      { ...form, icons: { "calendar.one": "mdi:home", "calendar.two": "" } },
      config
    ).entities,
    [{ entity: "calendar.one", icon: "mdi:home" }, "calendar.two"]
  );
});
