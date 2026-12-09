#!/usr/bin/env node
/**
 * TikTok Shop hook agent - a full, runnable ecommerce workflow on Pluck.
 *
 *   1. pull verified product facts from any store URL   (/api/v1/shopify-extract)
 *   2. score 3 candidate 3-second hooks with Jev        (/api/v1/score-hook)
 *   3. screen the winner for TikTok Shop policy risk    (/api/v1/tiktok-compliance)
 *   4. generate a 30s shot-by-shot script               (/api/v1/tiktok-script)
 *   5. price the grounded AI host pack (paid x402)       (/api/x402/product-pack)
 *
 * Step 5 stops at the live 402 challenge on purpose: the agent reports the
 * exact USDC price and never moves funds on its own.
 *
 *   node agents/tiktok-hook-agent.mjs
 *   node agents/tiktok-hook-agent.mjs --url https://plucklive.com/for/matcha \
 *        --hooks "Stop buying bitter brown matcha|This matcha foams in 3 seconds|Three grams, one whisk, zero bitterness"
 */
import { preview, probe, atomicToUsd } from "../src/lib/pluck.mjs";
import { kv } from "../src/lib/argv.mjs";

const args = kv(process.argv.slice(2));
const productUrl = args.url || "https://plucklive.com/for/skincare";
const hooks = (args.hooks
  ? args.hooks.split("|")
  : [
      "Stop buying bitter brown matcha before you watch this 3-second test",
      "This is what 3 grams of ceremonial matcha actually looks like",
      "I compared three matchas at $34 and this is the one that foams",
    ]
).map((h) => h.trim()).filter(Boolean);

const steps = {};

// 1. Grounded product facts
const product = await preview("shopify-extract", { url: productUrl });
steps.product = {
  title: product.title,
  priceUsd: product.priceUsd,
  currency: product.currency,
  variants: product.variants?.length ?? 0,
  facts: product.facts ?? [],
};

// 2. Score every hook, rank them
const scored = [];
for (const hook of hooks) {
  const s = await preview("score-hook", { hook, product: steps.product.title });
  scored.push({ hook, score: s.score, verdict: s.verdict, engine: s.engine });
}
scored.sort((a, b) => b.score - a.score);
steps.hookRanking = scored;
const winner = scored[0];

// 3. Policy screen on the winning line
steps.compliance = await preview("tiktok-compliance", { script: winner.hook });

// 4. Shot-by-shot script
const script = await preview("tiktok-script", {
  product: steps.product.title,
  audience: args.audience || "first-time buyers",
});
steps.script = {
  hooks: script.hooks?.slice(0, 3) ?? [],
  shots: script.shots ?? [],
};

// 5. Paid rail: show the price of the full host pack, do not pay
const paid = await probe("product-pack", { url: productUrl });
const accept = paid.challenge?.accepts?.[0];
steps.paidRail = {
  endpoint: "/api/x402/product-pack",
  httpStatus: paid.status,
  priceUsd: accept ? atomicToUsd(accept.amount) : null,
  network: accept?.network ?? null,
  asset: accept?.asset ?? null,
  note: "402 is expected: this starter kit never signs or moves funds by itself.",
};

const report = {
  generatedAt: new Date().toISOString(),
  productUrl,
  winner: winner.hook,
  ...steps,
};
console.log(JSON.stringify(report, null, 2));
