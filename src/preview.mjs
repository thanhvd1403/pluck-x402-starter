#!/usr/bin/env node
/**
 * Call Pluck's free preview rail (/api/v1/*) - same shape as the paid x402
 * endpoints, no key and no payment.
 *
 *   node src/preview.mjs url-markdown url=https://plucklive.com/for/skincare
 *   node src/preview.mjs shopify-extract url=https://plucklive.com/for/skincare
 *   node src/preview.mjs seo-meta-audit url=https://plucklive.com
 *   node src/preview.mjs score-hook hook="Stop buying bitter brown matcha" product="Uji Matcha"
 *   node src/preview.mjs github-repo repo=honojs/hono
 *   node src/preview.mjs classify-intent --post text="Is this still in stock?"
 */
import { preview } from "./lib/pluck.mjs";
import { kv } from "./lib/argv.mjs";

const [endpoint, ...rest] = process.argv.slice(2);
if (!endpoint) {
  console.error("usage: node src/preview.mjs <endpoint> key=value ... [--post]");
  process.exit(1);
}
const method = rest.includes("--post") ? "POST" : "GET";
const params = kv(rest.filter((a) => a !== "--post"));
const started = Date.now();
const data = await preview(endpoint, params, { method });
console.error(`# GET/POST ${endpoint} -> ${Date.now() - started}ms wall`);
console.log(JSON.stringify(data, null, 2));
