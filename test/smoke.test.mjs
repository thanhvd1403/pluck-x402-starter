/**
 * Offline unit tests (no network needed): node --test test/
 * The live capture path is exercised by `npm run capture`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { decodeChallenge, atomicToUsd, url } from "../src/lib/pluck.mjs";
import { parseMcpBody } from "../src/lib/mcp.mjs";
import { kv } from "../src/lib/argv.mjs";

test("url() drops undefined and encodes params", () => {
  const u = url("/api/v1/url-markdown", { url: "https://plucklive.com/for/skincare", n: undefined });
  assert.equal(u.searchParams.get("url"), "https://plucklive.com/for/skincare");
  assert.equal(u.searchParams.has("n"), false);
});

test("decodeChallenge() handles base64 and base64url", () => {
  const payload = JSON.stringify({ x402Version: 2, accepts: [{ amount: "2000", network: "eip155:8453" }] });
  const b64 = Buffer.from(payload).toString("base64");
  assert.deepEqual(decodeChallenge(b64), JSON.parse(payload));
  const b64url = b64.replace(/\+/g, "-").replace(/\//g, "_");
  assert.deepEqual(decodeChallenge(b64url), JSON.parse(payload));
  assert.equal(decodeChallenge(null), null);
});

test("atomicToUsd() converts 6-decimal USDC", () => {
  assert.equal(atomicToUsd("2000"), 0.002);
  assert.equal(atomicToUsd("50000"), 0.05);
});

test("parseMcpBody() reads JSON and SSE frames", () => {
  const msg = { jsonrpc: "2.0", id: 1, result: { serverInfo: { name: "pluck-mcp" } } };
  assert.deepEqual(parseMcpBody(JSON.stringify(msg)), msg);
  const sse = `event: message\ndata: ${JSON.stringify(msg)}\n\n`;
  assert.deepEqual(parseMcpBody(sse), msg);
});

test("kv() parses key=value pairs and skips flags", () => {
  assert.deepEqual(kv(["url=https://x.test/a=b", "--post", "n=2"]), { url: "https://x.test/a=b", n: "2" });
  assert.throws(() => kv(["nope"]));
});
