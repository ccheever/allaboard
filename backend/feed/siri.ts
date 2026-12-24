// 511's StopMonitoring reply, reduced to what the app reads:
// "train platform:minute platform:minute;train …", minutes since the epoch.

export type Snapshot = { asOf: number; calls: string };

// The most the `calls` bounds in app.sb admit.
export const LIMIT = 12000;

type Json = Record<string, unknown>;
const object = (value: unknown): Json => (value && typeof value === "object" ? (value as Json) : {});
const text = (value: unknown): string => (typeof value === "string" ? value : "");

export function snapshot(reply: unknown, now: number): Snapshot {
  const delivery = object(object(object(reply).ServiceDelivery ?? object(object(reply).Siri).ServiceDelivery));
  const monitoring = [delivery.StopMonitoringDelivery].flat().map(object)[0] ?? {};
  // An empty list is an answer: no trains are running. A missing one is not.
  if (!Array.isArray(monitoring.MonitoredStopVisit)) throw new Error("511 sent no MonitoredStopVisit list");

  const trains = new Map<string, Map<string, number>>();
  for (const visit of monitoring.MonitoredStopVisit) {
    const journey = object(object(visit).MonitoredVehicleJourney);
    const call = object(journey.MonitoredCall);
    // Until a train has a vehicle, 511 repeats its timetable and still calls it monitored.
    if (!text(journey.VehicleRef)) continue;
    const train = text(object(journey.FramedVehicleJourneyRef).DatedVehicleJourneyRef).match(/^[A-Z]?(\d{2,4})$/)?.[1];
    const platform = text(call.StopPointRef);
    const at = Date.parse(text(call.ExpectedDepartureTime) || text(call.ExpectedArrivalTime));
    if (!train || !/^7\d{4}$/.test(platform) || !Number.isFinite(at)) continue;
    if (at < now - 60_000) continue;
    if (!trains.has(train)) trains.set(train, new Map());
    trains.get(train)!.set(platform, Math.floor(at / 60_000));
  }

  // Soonest trains first, so if a reply is ever too long the loss is trains hours away.
  const entries = [...trains].map(([train, calls]) => ({
    first: Math.min(...calls.values()),
    line: `${train} ${[...calls].map(([platform, minute]) => `${platform}:${minute}`).join(" ")}`,
  })).sort((a, b) => a.first - b.first);
  let calls = "";
  for (const { line } of entries) {
    if (calls.length + line.length + 1 > LIMIT) break;
    calls += (calls ? ";" : "") + line;
  }
  return { asOf: now, calls };
}
