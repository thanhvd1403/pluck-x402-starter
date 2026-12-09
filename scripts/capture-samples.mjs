#!/usr/bin/env node
/**
 * Re-capture the sample JSON in examples/sample-output/ straight from the live
 * API, so the samples in this repo are always reproducible:
 *
 *   node scripts/capture-samples.mjs
 */
import { writeFile, mkdir } from "node:fs/promises";
import { preview, probe } from "../src/lib/pluck.mjs";
import { PluckMcpClient } from "../src/lib/mcp.mjs";

const dir = new URL("../examples/sample-output/", import.meta.url);
await mkdir(dir, { recursive: true });

const shots = {
  "url-markdown.json": () => preview("url-markdown", { url: "https://plucklive.com/for/skincare" }),
  "shopify-extract.json": () => preview("shopify-extract", { url: "https://plucklive.com/for/skincare" }),
  "seo-meta-audit.json": () => preview("seo-meta-audit", { url: "https://plucklive.com" }),
  "store-tech-stack.json": () => preview("store-tech-stack", { url: "https://plucklive.com" }),
  "domain-intel.json": () => preview("domain-intel", { domain: "plucklive.com" }),
  "github-repo.json": () => preview("github-repo", { repo: "honojs/hono" }),
  "score-hook.json": () => preview("score-hook", { hook: "Stop buying bitter brown matcha, look at this emerald foam", product: "Uji Matcha" }),
  "tiktok-compliance.json": () => preview("tiktok-compliance", { script: "Stop buying bitter brown matcha, look at this emerald foam" }),
  "tiktok-script.json": () => preview("tiktok-script", { product: "Uji Matcha", audience: "matcha lovers" }),
  "objection-replies.json": () => preview("objection-replies", { product: "Uji Matcha", price: "$34", objection: "Is it bitter" }),
  "competitor-audit.json": () => preview("competitor-audit", { url: "https://plucklive.com/for/skincare" }),
  "email-verify.json": () => preview("email-verify", { email: "hello@plucklive.com" }),
  "x402-challenge.json": () => probe("url-markdown", { url: "https://plucklive.com/for/skincare" }),
  "mcp-tools.json": async () => {
    const c = new PluckMcpClient({ clientName: "pluck-x402-starter/capture" });
    const init = await c.initialize();
    const tools = await c.listTools();
    const call = await c.callTool("extract_url_markdown", { url: "https://plucklive.com/for/skincare" });
    return { init, toolCount: tools.length, tools: tools.map((t) => t.name), sampleCall: call.json ?? call.text };
  },
};

const capture = { capturedAt: new Date().toISOString(), source: "https://plucklive.com" };
for (const [file, fn] of Object.entries(shots)) {
  try {
    const data = await fn();
    await writeFile(new URL(file, dir), JSON.stringify(data, null, 2) + "\n");
    capture[file] = "ok";
    console.error(`captured ${file}`);
  } catch (err) {
    capture[file] = `error: ${err.message}`;
    console.error(`FAILED ${file}: ${err.message}`);
  }
}
await writeFile(new URL("_capture-log.json", dir), JSON.stringify(capture, null, 2) + "\n");
