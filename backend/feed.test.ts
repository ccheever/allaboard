import { expect, test } from "bun:test";
import { LIMIT } from "./feed/siri";
import { scenario } from "./local";

test("the fetcher writes, anyone reads, and an older poll changes nothing", () => scenario(async ({ as }) => {
  const id = "caltrain";
  const fetcher = await as("!service/fetcher");
  const rider = await as("!public");
  expect(await rider.live({ id })).toBeNull();
  expect(await fetcher.publish({ id, asOf: 2000, calls: "129 70171:29468905" })).toBe(true);
  expect(await rider.live({ id })).toMatchObject({ asOf: 2000, calls: "129 70171:29468905" });
  expect(await fetcher.publish({ id, asOf: 1000, calls: "" })).toBe(false);
  expect(await rider.live({ id })).toMatchObject({ asOf: 2000 });
  // No trains running is news, and has to replace the trains that were.
  expect(await fetcher.publish({ id, asOf: 3000, calls: "" })).toBe(true);
  expect(await rider.live({ id })).toMatchObject({ asOf: 3000, calls: "" });
}));

test("nobody else can write", () => scenario(async ({ as }) => {
  const ada = await as("Ada");
  await expect(Promise.resolve().then(() => ada.publish({ id: "caltrain", asOf: 1, calls: "" }))).rejects.toThrow();
  expect(await (await as("!public")).live({ id: "caltrain" })).toBeNull();
}));

test("the longest snapshot the fetcher makes is stored whole", () => scenario(async ({ as }) => {
  const calls = "129 70171:29468905;".repeat(700).slice(0, LIMIT);
  expect(await (await as("!service/fetcher")).publish({ id: "caltrain", asOf: 1, calls })).toBe(true);
  expect((await (await as("!public")).live({ id: "caltrain" }))?.calls.length).toBe(LIMIT);
}));
