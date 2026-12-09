#!/usr/bin/env node
/**
 * Inspect (and optionally pay) a Pluck paid endpoint on Base USDC (x402 v2)
 * or Tempo (MPP). Without payment proof it prints the live 402 challenge and
 * exits 0 - that is the point: see the price before spending anything.
 *
 *   node src/x402.mjs url-markdown url=https://plucklive.com/for/skincare
 *   node src/x402.mjs score-hook hook="Stop buying bitter brown matcha" product="Uji Matcha"
 *
 * To actually settle, hand it proof from your x402 client:
 *   PLUCK_API_KEY=... node src/x402.mjs ...                # Pluck Pro key
 *   X_PAYMENT=0x... X_PAYMENT_HEADER=X-PAYMENT node src/... # signed x402 payload
 */
import { probe, paid, atomicToUsd } from "./lib/pluck.mjs";
import { kv } from "./lib/argv.mjs";

const [endpoint, ...rest] = process.argv.slice(2);
if (!endpoint) {
  console.error("usage: node src/x402.mjs <endpoint> key=value ...");
  process.exit(1);
}
const params = kv(rest);
const pluckKey = process.env.PLUCK_API_KEY;
const paymentHeaderName = process.env.X_PAYMENT_HEADER || "X-PAYMENT";
const paymentHeaderValue = process.env.X_PAYMENT;

let res;
if (pluckKey || paymentHeaderValue) {
  res = await paid(endpoint, params, { pluckKey, paymentHeaderName, paymentHeaderValue });
} else {
  res = await probe(endpoint, params);
}

const accept = res.challenge?.accepts?.[0];
const summary = {
  endpoint: `/api/x402/${endpoint}`,
  params,
  httpStatus: res.status,
  priceUsd: accept ? atomicToUsd(accept.amount) : null,
  network: accept?.network ?? null,
  asset: accept?.asset ?? null,
  payTo: accept?.payTo ?? null,
  settlement: res.settlement,
};
console.log(JSON.stringify({ summary, challenge: res.challenge ?? null, body: res.body }, null, 2));
