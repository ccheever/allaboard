import { exceptions, stations, trips, validFrom, validTo, weekly } from "./schedule";

// Everything here is a function of its arguments: the caller supplies the time, the place and
// the live feed. Times are milliseconds since the epoch; the timetable is Pacific time wherever
// the phone is.

const MINUTE = 60000;
const DAY = 86400000;
const SHOWN = 6;

type Place = { id: string; name: string; miles: number };
type Departure = {
  id: string; train: string; kind: string; toward: string;
  at: number; clock: string; day: string; live: boolean; late: number;
};
type Board = { north: Departure[]; south: Departure[]; holiday: string; expired: boolean };
type Call = { id: string; name: string; clock: string; live: boolean; late: number; gone: boolean };
type Train = { train: string; kind: string; toward: string; calls: Call[] };

// App logic on the web may not use Date, so the calendar is worked out here. A calendar day is
// held as its UTC midnight. Counting years from March puts the leap day last.
function dayOf(year: number, month: number, date: number): number {
  const y = month > 2 ? year : year - 1;
  const days = Math.floor(((month + 9) % 12 * 153 + 2) / 5) + date - 1;
  return (y * 365 + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + days - 719468) * DAY;
}

function yearOf(day: number): number {
  const guess = 1970 + Math.floor(day / DAY / 365.2425);
  return day < dayOf(guess, 1, 1) ? guess - 1 : day >= dayOf(guess + 1, 1, 1) ? guess + 1 : guess;
}

// Sunday is 0. The first day of 1970 was a Thursday.
function weekdayOf(day: number): number {
  return (Math.round(day / DAY) + 4) % 7;
}

// The US rule: daylight time runs from 2 a.m. on the second Sunday of March to 2 a.m. on the
// first Sunday of November.
function pacificOffset(ms: number): number {
  const year = yearOf(Math.floor(ms / DAY) * DAY);
  const march = dayOf(year, 3, 8);
  const november = dayOf(year, 11, 1);
  const start = march + ((7 - weekdayOf(march)) % 7) * DAY + 10 * 60 * MINUTE;
  const end = november + ((7 - weekdayOf(november)) % 7) * DAY + 9 * 60 * MINUTE;
  return ms >= start && ms < end ? -7 * 60 * MINUTE : -8 * 60 * MINUTE;
}

function two(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function pacificDay(ms: number): number {
  return Math.floor((ms + pacificOffset(ms)) / DAY) * DAY;
}

function dayKey(day: number): string {
  const year = yearOf(day);
  let month = 12;
  while (day < dayOf(year, month, 1)) month--;
  return `${year}${two(month)}${two(Math.round((day - dayOf(year, month, 1)) / DAY) + 1)}`;
}

// GTFS counts from twelve hours before noon, not from midnight, so that a train keeps its clock
// time on the two days a year when those differ.
function dayStart(day: number): number {
  const noon = day + 12 * 60 * MINUTE;
  return noon - pacificOffset(noon + 8 * 60 * MINUTE) - 12 * 60 * MINUTE;
}

function clockText(ms: number): string {
  const minutes = Math.floor((ms + pacificOffset(ms)) / MINUTE) % 1440;
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${two(minutes % 60)} ${hour < 12 ? "AM" : "PM"}`;
}

function dayText(ms: number, now: number): string {
  const ahead = Math.round((pacificDay(ms) - pacificDay(now)) / DAY);
  if (ahead <= 0) return "";
  if (ahead === 1) return "Tomorrow";
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].at(weekdayOf(pacificDay(ms)))!;
}

function servicesOn(day: number): number[] {
  const key = dayKey(day);
  if (key < validFrom || key > validTo) return [];
  const weekday = (weekdayOf(day) + 6) % 7;
  const regular = weekly
    .filter(([, days, from, to]) => days.charAt(weekday) === "1" && key >= from && key <= to)
    .map(([service]) => service);
  const exception = exceptions.find(([date]) => date === key);
  if (!exception) return regular;
  return regular.filter(service => !exception[2].includes(service)).concat(exception[1]);
}

function parseCalls(text: string): [number, number][] {
  return text.split(" ").map(call => {
    const [station, minute] = call.split(":");
    return [Number(station), Number(minute)];
  });
}

// The feed is "train platform:minute platform:minute;train …", minutes since the epoch.
function parseLive(feed: string): Map<string, Map<number, number>> {
  const byPlatform = new Map<string, number>();
  stations.forEach((station, i) => station[4].forEach(code => byPlatform.set(code, i)));
  const live = new Map<string, Map<number, number>>();
  for (const entry of feed.split(";")) {
    const [train, ...calls] = entry.split(" ");
    if (!train) continue;
    const times = new Map<number, number>();
    for (const call of calls) {
      const [code, minute] = call.split(":");
      const station = byPlatform.get(code);
      if (station !== undefined && Number(minute) > 0) times.set(station, Number(minute) * MINUTE);
    }
    live.set(train, times);
  }
  return live;
}

// Train numbers repeat every day, so a prediction belongs to the run it is within hours of.
// The timetable writes a holiday train as M129; the feed has its digits.
function liveAt(live: Map<string, Map<number, number>>, train: string, station: number, scheduled: number): number | undefined {
  const at = live.get(train.replace(/^[A-Z]/, ""))?.get(station);
  return at !== undefined && Math.abs(at - scheduled) < 6 * 60 * MINUTE ? at : undefined;
}

export function nearest(lat: number, lon: number): Place {
  return stationList("", true, lat, lon)[0];
}

export function stationList(query: string, located: boolean, lat: number, lon: number): Place[] {
  const wanted = query.trim().toLowerCase();
  const found = stations
    .filter(station => station[1].toLowerCase().includes(wanted))
    .map(([id, name, slat, slon]) => ({ id, name, miles: located ? miles(lat, lon, slat, slon) : -1 }));
  return located ? found.sort((a, b) => a.miles - b.miles) : found;
}

function miles(lat: number, lon: number, toLat: number, toLon: number): number {
  const rad = Math.PI / 180;
  const a = Math.sin((toLat - lat) * rad / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(toLat * rad) * Math.sin((toLon - lon) * rad / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function board(stationId: string, now: number, feed: string): Board {
  const station = stations.findIndex(s => s[0] === stationId);
  const live = parseLive(feed);
  const today = pacificDay(now);
  const north: Departure[] = [];
  const south: Departure[] = [];
  // Yesterday's service still has trains after midnight. Two days ahead reaches the next train
  // even from a station that some days skip.
  for (let ahead = -1; ahead <= 3; ahead++) {
    const day = today + ahead * DAY;
    const start = dayStart(day);
    const services = servicesOn(day);
    for (const [train, service, kind, direction, text] of trips) {
      if (!services.includes(service)) continue;
      const calls = parseCalls(text);
      const i = calls.findIndex(call => call[0] === station);
      if (i < 0 || i === calls.length - 1) continue;
      const [, minute] = calls.at(i)!;
      const [last] = calls.at(-1)!;
      const [, toward] = stations.at(last)!;
      const scheduled = start + minute * MINUTE;
      const predicted = liveAt(live, train, station, scheduled);
      const at = predicted ?? scheduled;
      if (at < now - MINUTE / 2) continue;
      (direction === "north" ? north : south).push({
        id: `${dayKey(day)}-${train}`, train, kind, toward,
        at, clock: clockText(scheduled), day: dayText(at, now),
        live: predicted !== undefined, late: Math.round((at - scheduled) / MINUTE),
      });
    }
  }
  const next = (list: Departure[]) => list.sort((a, b) => a.at - b.at).slice(0, SHOWN);
  return {
    north: next(north), south: next(south),
    holiday: exceptions.find(([date]) => date === dayKey(today))?.[3] ?? "",
    expired: dayKey(today) > validTo,
  };
}

// `id` is a Departure's: the service day and the train number.
export function trainCalls(id: string, now: number, feed: string): Train {
  const [key, number] = id.split("-");
  const day = dayOf(Number(key.slice(0, 4)), Number(key.slice(4, 6)), Number(key.slice(6, 8)));
  const services = servicesOn(day);
  const trip = trips.find(([train, service]) => train === number && services.includes(service));
  if (!trip) throw Object.assign(new Error("No such train"), { code: "E_NO_TRAIN" });
  const live = parseLive(feed);
  const start = dayStart(day);
  const calls = parseCalls(trip[4]).map(([station, minute]) => {
    const scheduled = start + minute * MINUTE;
    const predicted = liveAt(live, number, station, scheduled);
    const at = predicted ?? scheduled;
    const [stop, name] = stations.at(station)!;
    return {
      id: stop, name, clock: clockText(scheduled),
      live: predicted !== undefined, late: Math.round((at - scheduled) / MINUTE), gone: at < now,
    };
  });
  const { name: toward } = calls.at(-1)!;
  return { train: number, kind: trip[2], toward, calls };
}

export function stationNamed(id: string): Place {
  const [found, name] = stations.find(station => station[0] === id) ?? stations[0];
  return { id: found, name, miles: -1 };
}
