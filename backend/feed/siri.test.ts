import { expect, test } from "bun:test";
import { snapshot } from "./siri";

const now = Date.parse("2026-12-24T17:00:00Z");
const visit = (train: string | null, platform: string, expected: string | null, vehicle: string | null = train) => ({
  MonitoredVehicleJourney: {
    FramedVehicleJourneyRef: { DatedVehicleJourneyRef: train }, VehicleRef: vehicle,
    MonitoredCall: { StopPointRef: platform, AimedDepartureTime: "2026-12-24T17:05:00Z", ExpectedDepartureTime: expected },
  },
});
const reply = (...visits: unknown[]) => ({ ServiceDelivery: { StopMonitoringDelivery: { MonitoredStopVisit: visits } } });
const minute = (iso: string) => Date.parse(iso) / 60_000;

test("groups a train's calls and puts the soonest train first", () => {
  const { calls } = snapshot(reply(
    visit("142", "70172", "2026-12-24T17:30:10Z"),
    visit("M147", "70171", "2026-12-24T17:09:40Z"),
    visit("142", "70212", "2026-12-24T17:41:00Z"),
  ), now);
  expect(calls).toBe(`147 70171:${minute("2026-12-24T17:09:00Z")};142 70172:${minute("2026-12-24T17:30:00Z")} 70212:${minute("2026-12-24T17:41:00Z")}`);
});

test("leaves out calls with no prediction, and trains that have gone", () => {
  expect(snapshot(reply(visit("142", "70172", null), visit("140", "70172", "2026-12-24T16:50:00Z")), now).calls).toBe("");
});

test("a train with no vehicle yet has no prediction, only its timetable repeated", () => {
  expect(snapshot(reply(visit("142", "70172", "2026-12-24T17:09:00Z", null)), now).calls).toBe("");
});

test("refuses a reply that is not a list of trains", () => {
  expect(() => snapshot({ error: "Invalid API key" }, now)).toThrow("MonitoredStopVisit");
});
