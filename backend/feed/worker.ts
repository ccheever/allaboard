import { client, createSession, id } from "../api";
import { target, type SnapbackService_fetcher } from "../edge/bindings";
import { snapshot } from "./siri";

// The only thing that talks to 511, so the only thing that holds the key. 511 allows a key 60
// requests an hour, which is why this runs on a schedule and never on a rider's request.

type Env = {
  SB7_SERVICE_fetcher: SnapbackService_fetcher;
  STORAGE: { fetch(url: string, init: RequestInit): Promise<Response> };
  FEED_URL: string;
  FEED_KEY: string;
};

const ROW = id("Feed", "caltrain");

async function poll(env: Env, now: number): Promise<void> {
  // The key travels in the URL, so no error may carry the URL out of here.
  const response = await fetch(env.FEED_URL + encodeURIComponent(env.FEED_KEY), { signal: AbortSignal.timeout(15_000) })
    .catch(() => { throw new Error("511 did not answer"); });
  if (!response.ok) throw new Error(`511 answered ${response.status}`);
  const { asOf, calls } = snapshot(await response.json(), now);
  const decision = await env.SB7_SERVICE_fetcher.invoke({
    ...target, partition: "shared", call: "publish", id: `poll-${asOf}`, args: { id: ROW, asOf, calls },
  });
  if (decision.kind !== "Accepted") throw new Error(`Snapback did not store the poll: ${decision.kind}`);
}

async function live(env: Env): Promise<Response> {
  // Not `connect`: it asks fetch to fail on redirects, an option Workers do not have.
  const session = createSession({
    environment: target.environment, actor: "!public",
    transport: async (frame: Uint8Array) => {
      const response = await env.STORAGE.fetch("https://storage.internal/sb7/1", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: new Uint8Array(frame),
      });
      if (!response.ok) throw new Error(`Snapback answered ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    },
  });
  try {
    // Null before the first poll. A failed read throws, and is not the same thing.
    const { asOf, calls } = await client(session).live({ id: ROW }) ?? { asOf: 0, calls: "" };
    return Response.json({ asOf, calls }, { headers: { "Cache-Control": "public, max-age=15" } });
  } finally {
    await session.close();
  }
}

export default {
  async scheduled(event: { scheduledTime: number }, env: Env): Promise<void> {
    await poll(env, event.scheduledTime);
  },
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    const response = request.method === "GET" && path === "/live"
      ? await live(env).catch(() => new Response("Live times are unavailable", { status: 503 }))
      : new Response("Not found", { status: 404 });
    // Anyone may read the timetable; there is nothing here to protect from another origin.
    response.headers.set("Access-Control-Allow-Origin", "*");
    return response;
  },
};
