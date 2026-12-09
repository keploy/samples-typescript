// Reads what the fake ingest received (test/fake-ingest.mjs), for the smoke
// test. A batch is what the SDK posts: {sessionId, batchId, events, metadata,
// sdk, captureIdentity}; an event is {type: "dom" | "network", data, seq},
// a "dom" event's data an rrweb event.

/** The fake ingest the tests start, and the made-up key the test build carries. */
export const FAKE_INGEST = {
  origin: "http://127.0.0.1:8787",
  endpoint: "http://127.0.0.1:8787/ui/v1/ingest",
  key: "kep_fake_ingest_key_for_the_smoke_test",
};

const RRWEB_META = 4; // the page a recording is on: {href, width, height}, plus cause for a route change
const RRWEB_INCREMENTAL = 3;
const RRWEB_MOUSE = 2; // an incremental event's source: a mouse interaction
const RRWEB_CLICK = 2; // a mouse interaction's type: a click
const RRWEB_INPUT = 5; // an incremental event's source: a field's value

/** Everything the fake ingest received, in order: {kind: "batch", batch} or {kind: "complete", sessionId}. */
export async function received() {
  const response = await fetch(`${FAKE_INGEST.origin}/__received`);
  return response.json();
}

/** The sessions that posted batches, in the order they started (each batch's metadata.timestamp). */
export function sessionIdsIn(log) {
  const started = new Map();
  for (const r of log) {
    if (r.kind === "batch" && !started.has(r.batch.sessionId)) started.set(r.batch.sessionId, r.batch.metadata?.timestamp);
  }
  return [...started].sort((a, b) => a[1] - b[1]).map(([id]) => id);
}

export function batchesOf(log, sessionId) {
  return log.filter((r) => r.kind === "batch" && r.batch.sessionId === sessionId).map((r) => r.batch);
}

/** A session's events, in the order the SDK queued them. */
export function eventsOf(batches) {
  return batches.flatMap((b) => b.events).sort((a, b) => a.seq - b.seq);
}

const path = (url) => {
  const u = new URL(url);
  return u.pathname + u.search;
};

/** The recorded calls to the shop's own API, as "METHOD /path?query", with the call itself. */
export function apiCalls(events) {
  return events
    .filter((e) => e.type === "network" && new URL(e.data.url).pathname.startsWith("/api/"))
    .map((e) => ({ name: `${e.data.method} ${path(e.data.url)}`, call: e.data }));
}

/** Route changes without a page load (a single-page app's), with what moved the page. */
export function routeChanges(events) {
  return events
    .filter((e) => e.type === "dom" && e.data.type === RRWEB_META && e.data.data.cause)
    .map((e) => ({ path: new URL(e.data.data.href).pathname, cause: e.data.data.cause }));
}

/** The pages loaded, from rrweb's own Meta events (one per load; none for a route change). */
export function pageLoads(events) {
  return events
    .filter((e) => e.type === "dom" && e.data.type === RRWEB_META && !e.data.data.cause)
    .map((e) => new URL(e.data.data.href).pathname);
}

/** The value of every field change the recording holds, as recorded. */
export function typedValues(events) {
  return events
    .filter((e) => e.type === "dom" && e.data.type === RRWEB_INCREMENTAL && e.data.data.source === RRWEB_INPUT)
    .map((e) => e.data.data.text);
}

/** How many clicks the recording holds. */
export function clickCount(events) {
  return events.filter(
    (e) => e.type === "dom" && e.data.type === RRWEB_INCREMENTAL && e.data.data.source === RRWEB_MOUSE && e.data.data.type === RRWEB_CLICK,
  ).length;
}

const RRWEB_FULL_SNAPSHOT = 2;
const RRWEB_MUTATION = 0;
const MIN_STABLE_SDK = [3, 3, 0];

/**
 * Whether `version` is `@keploy/capture-sdk >= 3.3.0` by semver precedence.
 * Replay flags recordings from older SDKs as legacy (`legacy-brittle-selector`)
 * and withholds stable attribute selectors because those SDKs do not stamp
 * `data-keploy-mask` onto `maskSelectors` targets.
 */
export function hasStableSelectors(version) {
  if (typeof version !== "string") return false;
  const m =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(
      version,
    );
  if (m === null) return false;
  const [major, minor, patch] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const prerelease = m[4];
  const [minMajor, minMinor, minPatch] = MIN_STABLE_SDK;
  if (major !== minMajor) return major > minMajor;
  if (minor !== minMinor) return minor > minMinor;
  if (patch !== minPatch) return patch > minPatch;
  return prerelease === undefined;
}

function walkRrwebNode(node, visit) {
  if (!node || typeof node !== "object") return;
  visit(node);
  if (Array.isArray(node.childNodes)) {
    for (const child of node.childNodes) walkRrwebNode(child, visit);
  }
}

/**
 * Whether the recorded rrweb DOM events carry a `data-keploy-mask` stamp
 * (added by @keploy/capture-sdk >= 3.3.0 for maskSelectors) on the element
 * with the given `data-testid`.
 */
export function hasMaskStamp(events, testId) {
  const ids = new Set();
  const stamped = new Set();
  const inspect = (node) => {
    const attrs = node?.attributes;
    if (!attrs || typeof attrs !== "object") return;
    if (attrs["data-testid"] === testId && typeof node.id === "number") ids.add(node.id);
    if (Object.hasOwn(attrs, "data-keploy-mask") && attrs["data-keploy-mask"] !== "false" && typeof node.id === "number") {
      stamped.add(node.id);
    }
  };
  for (const e of events) {
    if (e.type !== "dom" || !e.data) continue;
    if (e.data.type === RRWEB_FULL_SNAPSHOT) {
      walkRrwebNode(e.data.data?.node, inspect);
    } else if (e.data.type === RRWEB_INCREMENTAL && e.data.data?.source === RRWEB_MUTATION) {
      for (const add of e.data.data.adds ?? []) walkRrwebNode(add.node, inspect);
      for (const attr of e.data.data.attributes ?? []) {
        const a = attr?.attributes;
        if (!a || typeof attr.id !== "number") continue;
        if (a["data-testid"] === testId) ids.add(attr.id);
        if (Object.hasOwn(a, "data-keploy-mask")) {
          if (a["data-keploy-mask"] === null || a["data-keploy-mask"] === "false") {
            stamped.delete(attr.id);
          } else {
            stamped.add(attr.id);
          }
        }
      }
    }
  }
  for (const id of ids) {
    if (stamped.has(id)) return true;
  }
  return false;
}
