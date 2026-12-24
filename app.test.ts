import { expect, test } from "bun:test";
import { board, nearest, stationList, trainCalls } from "./app";

const at = (iso: string) => Date.parse(iso);
const minute = (iso: string) => at(iso) / 60_000;

test("the nearest station to Stanford's main quad is Palo Alto or California Avenue", () => {
  expect(["palo_alto", "california_ave"]).toContain(nearest(37.4275, -122.1697).id);
});

test("every station finds itself", () => {
  for (const { id } of stationList("", false, 0, 0)) {
    const [, , lat, lon] = require("./schedule").stations.find((s: string[]) => s[0] === id);
    expect(nearest(lat, lon).id).toBe(id);
  }
});

test("search ignores case and keeps the line's order without a location", () => {
  expect(stationList(" SAN m", false, 0, 0).map(s => s.name)).toEqual(["San Mateo", "San Martin"]);
});

test("Christmas Eve runs the modified service and Christmas the weekend one", () => {
  const eve = board("palo_alto", at("2026-12-24T09:00:00-08:00"), "");
  expect(eve.holiday).toBe("Christmas Eve");
  expect(eve.north.every(d => d.train.startsWith("M"))).toBe(true);
  const christmas = board("palo_alto", at("2026-12-25T09:00:00-08:00"), "");
  expect(christmas.holiday).toBe("Christmas Day");
  expect(christmas.north[0].train).toStartWith("6");
  expect(board("palo_alto", at("2026-12-23T09:00:00-08:00"), "").holiday).toBe("");
});

test("after midnight, last night's trains are still on the board", () => {
  const now = at("2026-12-24T00:10:00-08:00");
  const { south } = board("palo_alto", now, "");
  expect(south[0].id).toStartWith("20261223-");
  expect(south[0].at).toBeLessThan(now + 90 * 60_000);
  expect(south.map(d => d.at)).toEqual(south.map(d => d.at).toSorted((a, b) => a - b));
});

test("late at night the next train is tomorrow's, and says so", () => {
  const { north } = board("san_francisco", at("2026-12-23T23:59:00-08:00"), "");
  expect(north).toEqual([]);
  const evening = board("gilroy", at("2026-12-23T22:00:00-08:00"), "").north[0];
  expect(evening.day).toBe("Tomorrow");
});

test("a terminus lists no train that ends there", () => {
  const now = at("2026-12-23T12:00:00-08:00");
  expect(board("san_francisco", now, "").north).toEqual([]);
  expect(board("san_francisco", now, "").south.length).toBe(6);
});

test("clock times are Pacific in winter", () => {
  const { clock, at: when } = board("palo_alto", at("2026-12-23T09:00:00-08:00"), "").north[0];
  const pacific = new Date(when).toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" });
  expect(clock).toBe(pacific.replace("\u202f", " "));
});

test("a late train stays on the board past its time, and an early one leaves", () => {
  const now = at("2026-12-23T12:00:00-08:00");
  const next = board("palo_alto", now, "").north[0];
  const later = next.at + 3 * 60_000;
  expect(board("palo_alto", later, "").north[0].id).not.toBe(next.id);
  const late = board("palo_alto", later, `${next.train} 70171:${next.at / 60_000 + 9}`).north[0];
  expect(late).toMatchObject({ id: next.id, live: true, late: 9, clock: next.clock });
  const gone = board("palo_alto", now, `${next.train} 70171:${minute("2026-12-23T11:55:00-08:00")}`).north[0];
  expect(gone.id).not.toBe(next.id);
});

test("a prediction applies to today's run, not tomorrow's", () => {
  const now = at("2026-12-22T12:00:00-08:00");
  const next = board("palo_alto", now, "").north[0];
  const feed = `${next.train} 70171:${next.at / 60_000 + 4}`;
  expect(trainCalls(`20261222-${next.train}`, now, feed).calls.find(c => c.id === "palo_alto")).toMatchObject({ live: true, late: 4 });
  expect(trainCalls(`20261223-${next.train}`, now, feed).calls.some(c => c.live)).toBe(false);
});

test("the feed's plain number finds a holiday train", () => {
  const now = at("2026-12-24T12:00:00-08:00");
  const next = board("palo_alto", now, "").north[0];
  const feed = `${next.train.slice(1)} 70171:${next.at / 60_000 + 2}`;
  expect(board("palo_alto", now, feed).north[0]).toMatchObject({ id: next.id, live: true, late: 2 });
});

test("once the timetable ends the board is empty and says why", () => {
  const over = board("palo_alto", at("2027-02-01T12:00:00-08:00"), "");
  expect(over).toMatchObject({ north: [], south: [], expired: true });
  expect(board("palo_alto", at("2027-01-31T12:00:00-08:00"), "").expired).toBe(false);
});

test("a train nobody runs is refused", () => {
  expect(() => trainCalls("20261223-9999", at("2026-12-23T12:00:00-08:00"), "")).toThrow("No such train");
});
