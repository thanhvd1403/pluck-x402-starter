#!/usr/bin/env node
/**
 * Talk to Pluck's official MCP server from plain Node - no SDK required.
 *
 *   node src/mcp.mjs init                         # handshake + server info
 *   node src/mcp.mjs list                         # list the 16 MCP tools
 *   node src/mcp.mjs call extract_url_markdown url=https://plucklive.com
 *   node src/mcp.mjs call score_tiktok_hook hook="Stop buying bitter brown matcha"
 */
import { PluckMcpClient } from "./lib/mcp.mjs";
import { kv } from "./lib/argv.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const client = new PluckMcpClient({ clientName: "pluck-x402-starter" });

if (cmd === "init") {
  const r = await client.initialize();
  console.log(JSON.stringify({ sessionId: client.sessionId, ...r }, null, 2));
} else if (cmd === "list") {
  await client.initialize();
  const tools = await client.listTools();
  console.log(JSON.stringify(tools.map((t) => ({ name: t.name, description: t.description })), null, 2));
} else if (cmd === "call") {
  const [name, ...pairs] = rest;
  if (!name) throw new Error("usage: node src/mcp.mjs call <tool> key=value ...");
  await client.initialize();
  const { json, text } = await client.callTool(name, kv(pairs));
  console.log(JSON.stringify(json ?? { text }, null, 2));
} else {
  console.log(`usage:
  node src/mcp.mjs init
  node src/mcp.mjs list
  node src/mcp.mjs call <tool> key=value ...`);
  process.exit(cmd ? 1 : 0);
}
