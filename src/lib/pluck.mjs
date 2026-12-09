/**
 * Tiny zero-dependency client for Pluck Live (https://plucklive.com).
 *
 * Two rails:
 *   1. Free preview rail  -> GET/POST https://plucklive.com/api/v1/<endpoint>
 *      Same response shape as the paid endpoints, no key, no payment.
 *   2. Paid x402 v2 rail  -> /api/x402/<endpoint>
 *      Answers 402 with a base64 `payment-required` header describing the
 *      Base USDC price; a paying client signs that challenge and replays it.
 *      A Pluck Pro key can be sent as `x-pluck-key` instead.
 */

export const BASE_URL = process.env.PLUCK_BASE_URL || "https://plucklive.com";

const PREVIEW_PATH = "/api/v1";
const X402_PATH = "/api/x402";

/** Build a URL with query params, dropping undefined values. */
export function url(path, params = {}) {
  const u = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) u.searchParams.set(k, String(v));
  }
  return u;
}

/**
 * Call a free /api/v1/* preview endpoint and return parsed JSON.
 * @param {string} endpoint e.g. "url-markdown", "score-hook", "seo-meta-audit"
 * @param {object} params   query params (or the JSON body for POST endpoints)
 */
export async function preview(endpoint, params = {}, { method = "GET" } = {}) {
  const m = method.toUpperCase();
  const target = m === "GET" ? url(`${PREVIEW_PATH}/${endpoint}`, params) : new URL(BASE_URL + `${PREVIEW_PATH}/${endpoint}`);
  const res = await fetch(target, {
    method: m,
    headers: m === "GET" ? { accept: "application/json" } : { "content-type": "application/json", accept: "application/json" },
    body: m === "GET" ? undefined : JSON.stringify(params),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`preview ${endpoint} -> HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return JSON.parse(text);
}

/** Decode the base64 / base64url `payment-required` challenge of an x402 v2 402. */
export function decodeChallenge(headerValue) {
  if (!headerValue) return null;
  const b64 = headerValue.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
}

/**
 * Probe a paid /api/x402/* endpoint without paying.
 * Returns { status, challenge, body } where `challenge` is the decoded x402 v2
 * payment requirement (network, amount in atomic USDC, asset, payTo) or null.
 */
export async function probe(endpoint, params = {}, { method = "GET", headers = {} } = {}) {
  const m = method.toUpperCase();
  const target = m === "GET" ? url(`${X402_PATH}/${endpoint}`, params) : new URL(BASE_URL + `${X402_PATH}/${endpoint}`);
  const res = await fetch(target, {
    method: m,
    headers: { accept: "application/json", ...(m === "GET" ? {} : { "content-type": "application/json" }), ...headers },
    body: m === "GET" ? undefined : JSON.stringify(params),
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 500) }; }
  return {
    status: res.status,
    challenge: decodeChallenge(res.headers.get("payment-required")),
    httpAuthenticate: res.headers.get("www-authenticate"),
    body,
  };
}

/**
 * Call a paid /api/x402/* endpoint.
 *
 * This kit does NOT hold a private key and will never move funds by itself.
 * Supply proof of payment from the x402 client of your choice:
 *
 *   pluckKey            -> sent as `x-pluck-key` (Pluck Pro key from
 *                          https://plucklive.com/api/billing/instant?plan=pass)
 *   paymentHeaderName + paymentHeaderValue -> the signed x402 payload, e.g.
 *                          PAYMENT-SIGNATURE / X-PAYMENT (whatever your
 *                          x402 v2 client produces)
 *
 * Without those it returns { status: 402, challenge } so you can inspect the
 * price instead of silently failing.
 */
export async function paid(endpoint, params = {}, opts = {}) {
  const { method = "GET" } = opts;
  const headers = {};
  if (opts.pluckKey) headers["x-pluck-key"] = opts.pluckKey;
  if (opts.paymentHeaderName && opts.paymentHeaderValue) headers[opts.paymentHeaderName] = opts.paymentHeaderValue;

  const m = method.toUpperCase();
  const target = m === "GET" ? url(`${X402_PATH}/${endpoint}`, params) : new URL(BASE_URL + `${X402_PATH}/${endpoint}`);
  const res = await fetch(target, {
    method: m,
    headers: { accept: "application/json", ...(m === "GET" ? {} : { "content-type": "application/json" }), ...headers },
    body: m === "GET" ? undefined : JSON.stringify(params),
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 500) }; }
  return {
    status: res.status,
    settlement: res.headers.get("payment-response") || res.headers.get("x-payment-response") || null,
    challenge: decodeChallenge(res.headers.get("payment-required")),
    body,
  };
}

/** USDC atomic units (6 decimals) -> dollars. */
export function atomicToUsd(atomic) {
  return Number(atomic) / 1e6;
}
