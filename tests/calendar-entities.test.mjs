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

test("the editor keeps the order the keys were written in", () => {
  const keys = (config, changes) =>
    Object.keys(formToConfig({ ...configToForm(config), ...changes }, config));

  assert.deepEqual(keys(old), ["type", "entities", "bullet_type"]);
  assert.deepEqual(keys(old, { title: "Agenda", layout: "rows" }), [
    "type",
    "entities",
    "bullet_type",
    "layout",
    "title",
  ]);

  const rows = { layout: "rows", ...old };

  assert.deepEqual(keys(rows, { bullet_type: "disc" }), Object.keys(rows));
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
