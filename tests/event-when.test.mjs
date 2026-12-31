import assert from "node:assert/strict";
import { test } from "node:test";
import { currentEvents, formatWhen } from "../src/utils/event-when.ts";

const options = (now, changes = {}) => ({
  now: new Date(now),
  language: "en-GB",
  timeZone: "Europe/London",
  hour12: false,
  ...changes,
});

// 2026-12-31 is a Thursday.
const NOON = "2026-12-31T12:00:00Z";

const when = (start, end, now = NOON, changes) =>
  formatWhen({ start, end }, options(now, changes));

test("an all-day event ends on the day before its end date", () => {
  assert.equal(when("2026-12-31", "2027-01-01"), "Today");
  assert.equal(when("2026-12-29", "2027-01-01"), "Ends today");
  assert.equal(when("2026-12-25", "2027-01-02"), "Ends tomorrow");
  assert.equal(when("2026-12-31", "2027-01-04"), "Ends Sunday");
  assert.equal(when("2026-12-31", "2027-01-08"), "Ends 7 Jan");
  assert.equal(when("2027-01-01", "2027-01-02"), "Tomorrow");
  assert.equal(when("2027-01-02", "2027-01-03"), "Saturday");
});

test("all-day events keep their dates in every time zone", () => {
  const event = { start: "2026-12-31", end: "2027-01-01" };

  for (const [timeZone, before, last, after] of [
    [
      "America/Los_Angeles",
      "2026-12-31T07:59:00Z",
      "2027-01-01T07:59:00Z",
      "2027-01-01T08:00:00Z",
    ],
    [
      "Pacific/Auckland",
      "2026-12-30T10:59:00Z",
      "2026-12-31T10:59:00Z",
      "2026-12-31T11:00:00Z",
    ],
  ]) {
    const at = (now) => options(now, { timeZone });

    assert.equal(formatWhen(event, at(before)), "Tomorrow", timeZone);
    assert.equal(formatWhen(event, at(last)), "Today", timeZone);
    assert.equal(currentEvents([event], at(last)).length, 1, timeZone);
    assert.equal(currentEvents([event], at(after)).length, 0, timeZone);
  }
});

test("a timed event across midnight names the right day", () => {
  const start = "2026-12-31T22:00:00Z";
  const end = "2027-01-01T02:00:00Z";

  assert.equal(when(start, end), "22:00");
  assert.equal(
    when(start, end, "2026-12-31T23:00:00Z"),
    "Until tomorrow 02:00"
  );
  assert.equal(when(start, end, "2027-01-01T01:00:00Z"), "Until 02:00");
  assert.equal(
    when(start, "2027-01-01T00:00:00Z", "2026-12-31T23:00:00Z"),
    "Until 00:00"
  );
  assert.equal(
    when(start, end, NOON, { timeZone: "Asia/Tokyo" }),
    "Tomorrow 07:00"
  );
});
