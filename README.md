# Pluck + MCP + x402 starter (TikTok Shop / ecommerce agent template)

A small, zero-dependency, runnable starter for [Pluck](https://plucklive.com) —
the ecommerce + TikTok Shop agent API. It shows the three ways an agent can use
Pluck today:

| Rail | What it is | Auth |
| --- | --- | --- |
| **MCP** | Official Streamable HTTP MCP server at `https://plucklive.com/api/mcp` | none |
| **Free preview** | `GET/POST https://plucklive.com/api/v1/<endpoint>` — same JSON shape as the paid endpoints | none |
| **Paid x402 v2** | `/api/x402/<endpoint>` — pay per call in USDC on Base (`eip155:8453`) or OUSD on Tempo (MPP) | payment proof or `x-pluck-key` |

No API keys, no SDKs, no `npm install`. Node 18+ (`fetch` built in).

> Built as an open-source example for a Pluck Taskmarket bounty.

- Pluck: <https://plucklive.com>
- Developer & agent hub (16 x402 endpoints, pricing, discovery manifests): <https://plucklive.com/agents>

---

## 1. Connect the MCP server (one line)

Claude Code:

```bash
claude mcp add --transport http pluck https://plucklive.com/api/mcp
```

Cursor / Claude Desktop (`mcp/cursor.json`, `mcp/claude-desktop.json`):

```json
{
  "mcpServers": {
    "pluck": {
      "type": "http",
      "url": "https://plucklive.com/api/mcp"
    }
  }
}
```

The server is stateless Streamable HTTP with `authentication: none` — see its
discovery card at <https://plucklive.com/.well-known/mcp.json>. 16 tools,
including `extract_shopify_product`, `score_tiktok_hook`, `audit_seo_geo_meta`,
`check_tiktok_compliance`, `generate_tiktok_script`, `ask_product_host`.

### Call it from plain Node (no MCP SDK)

```bash
node src/mcp.mjs init                                   # handshake, serverInfo
node src/mcp.mjs list                                   # all 16 tools
node src/mcp.mjs call extract_url_markdown url=https://plucklive.com
```

`src/lib/mcp.mjs` is ~90 lines: `initialize` → `notifications/initialized` →
`tools/list` → `tools/call`, handling both plain JSON and SSE responses. Copy
it into your own agent if you already have an HTTP stack.

## 2. Free preview calls (`/api/v1/*`)

```bash
node src/preview.mjs shopify-extract url=https://plucklive.com/for/skincare
node src/preview.mjs seo-meta-audit url=https://plucklive.com
node src/preview.mjs store-tech-stack url=https://plucklive.com
node src/preview.mjs domain-intel domain=plucklive.com
node src/preview.mjs github-repo repo=honojs/hono
node src/preview.mjs email-verify email=hello@plucklive.com
node src/preview.mjs score-hook hook="Stop buying bitter brown matcha" product="Uji Matcha"
node src/preview.mjs tiktok-compliance script="Stop buying bitter brown matcha"
node src/preview.mjs tiktok-script product="Uji Matcha" audience="matcha lovers"
node src/preview.mjs objection-replies product="Uji Matcha" price='$34' objection="Is it bitter"
node src/preview.mjs competitor-audit url=https://plucklive.com/for/skincare
node src/preview.mjs url-markdown url=https://plucklive.com/for/skincare
```

Real output, captured live from plucklive.com (see `examples/sample-output/`):

```console
$ node src/preview.mjs score-hook hook="Stop buying bitter brown matcha" product="Uji Matcha"
{
  "score": 1.99,
  "verdict": "strong",
  "probabilities": {
    "0": 0.039277676749304526,
    "1": 0.20502962110052683,
    "2": 0.47883050204241906,
    "3": 0.2768622001077496
  },
  "engine": "gemini-decision-1",
  "latencyMs": 171
}
```

```console
$ node src/preview.mjs shopify-extract url=https://plucklive.com/for/skincare
{
  "sourceUrl": "https://plucklive.com/for/skincare",
  "title": "Pluck for Skincare & Serums | Interactive AI TikTok Shop Host",
  "brand": "Plucklive",
  "priceUsd": 29,
  "currency": "USD",
  "variants": [{ "id": "v-default", "label": "Standard", "priceCents": 2900, "inStock": true }],
  ...
}
```

## 3. Paid rail: x402 v2 on Base USDC / MPP on Tempo

Ask any paid endpoint for its price without paying — the server answers `402`
with a base64 `payment-required` header:

```bash
$ node src/x402.mjs url-markdown url=https://plucklive.com/for/skincare
{
  "summary": {
    "endpoint": "/api/x402/url-markdown",
    "httpStatus": 402,
    "priceUsd": 0.002,
    "network": "eip155:8453",
    "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    "payTo": "0xF6e3166Bf52751813215A0e2BF2f96B6f7DdC228"
  },
  "challenge": { "x402Version": 2, "accepts": [ ... ] }
}
```

`src/lib/pluck.mjs#decodeChallenge` turns that header into JSON, and
`paid()` replays your proof of payment:

```bash
# Pluck Pro key instead of per-call payment:
PLUCK_API_KEY=... node src/x402.mjs seo-meta-audit url=https://plucklive.com

# Or a signed x402 payload from the client of your choice:
X_PAYMENT_HEADER=PAYMENT-SIGNATURE X_PAYMENT=... node src/x402.mjs seo-meta-audit url=https://plucklive.com
```

This kit deliberately **never signs or moves funds by itself** — you bring the
signer (any x402 v2 client), it brings the HTTP plumbing. Discovery manifests:
<https://plucklive.com/.well-known/x402.json> ·
<https://plucklive.com/openapi.json> ·
<https://plucklive.com/llms.txt> · <https://plucklive.com/.well-known/agent-card.json>.

## 4. Full agent workflow

```bash
node agents/tiktok-hook-agent.mjs \
  --url https://plucklive.com/for/matcha \
  --hooks "Stop buying bitter brown matcha|This is what 3 grams looks like|I tested three matchas at \$34"
```

It extracts grounded product facts, scores and ranks the hooks with Google Jev,
policy-screens the winner, generates a 30s shot-by-shot script, then reports the
live x402 price of the full `product-pack` host spec. A real run is committed at
`examples/sample-output/tiktok-hook-agent-run.json`.

## Repo layout

```
src/
  mcp.mjs            # MCP CLI: init / list / call
  preview.mjs        # free /api/v1/* caller
  x402.mjs           # 402 challenge inspector + paid call
  lib/mcp.mjs        # ~90-line Streamable HTTP MCP client (JSON + SSE)
  lib/pluck.mjs      # fetch wrapper: preview / probe / paid / decodeChallenge
  lib/argv.mjs       # key=value argv parsing
agents/
  tiktok-hook-agent.mjs
mcp/                 # Cursor / Claude Desktop configs
examples/sample-output/   # real JSON captured from plucklive.com
scripts/capture-samples.mjs  # re-capture every sample live
test/smoke.test.mjs  # offline unit tests
```

## Reproduce the samples

```bash
npm test                 # offline unit tests
npm run capture          # live re-capture of examples/sample-output/
```

The samples were captured on 2026-12-09 against the production API. Numbers
such as hook scores, SEO grades and domain records are whatever the live
services returned at that moment — re-run `npm run capture` for fresh ones.

## The 16 x402 endpoints (Base USDC, per call)

`url-markdown` $0.002 · `email-verify` $0.002 · `domain-intel` $0.002 ·
`github-repo` $0.003 · `reddit-thread` $0.004 · `store-tech-stack` $0.003 ·
`classify-intent` $0.003 · `seo-meta-audit` $0.005 · `shopify-extract` $0.005 ·
`tiktok-compliance` $0.005 · `score-hook` $0.01 · `tiktok-script` $0.02 ·
`objection-replies` $0.02 · `score-hooks-batch` $0.02 · `competitor-audit` $0.03 ·
`product-pack` $0.05. Live list: <https://plucklive.com/agents>.

## License

MIT — see [LICENSE](LICENSE).
