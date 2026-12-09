/**
 * Minimal zero-dependency MCP client for Pluck's Streamable HTTP server.
 *
 *   endpoint: https://plucklive.com/api/mcp
 *   auth:     none (the MCP server proxies the /api/v1 preview rail)
 *
 * It speaks just enough of the MCP 2025-06-18 lifecycle for a starter kit:
 * initialize -> notifications/initialized -> tools/list -> tools/call.
 * Responses may be plain JSON or SSE (`data: {...}` frames); both are handled.
 */

export const MCP_URL = process.env.PLUCK_MCP_URL || "https://plucklive.com/api/mcp";

export class PluckMcpClient {
  constructor({ url = MCP_URL, clientName = "pluck-mcp-demo", clientVersion = "1.0.0" } = {}) {
    this.url = url;
    this.clientName = clientName;
    this.clientVersion = clientVersion;
    this.sessionId = null;
    this.nextId = 1;
  }

  async #post(payload) {
    const headers = {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    };
    if (this.sessionId) headers["mcp-session-id"] = this.sessionId;

    const res = await fetch(this.url, { method: "POST", headers, body: JSON.stringify(payload) });
    const sid = res.headers.get("mcp-session-id");
    if (sid) this.sessionId = sid;

    const text = await res.text();
    if (!res.ok) throw new Error(`MCP HTTP ${res.status}: ${text.slice(0, 300)}`);
    if (!text) return null; // notifications get an empty 202
    return parseMcpBody(text);
  }

  async #rpc(method, params) {
    const id = this.nextId++;
    const msg = await this.#post({ jsonrpc: "2.0", id, method, params });
    if (msg?.error) throw new Error(`MCP ${method}: ${msg.error.message || JSON.stringify(msg.error)}`);
    return msg?.result;
  }

  async initialize() {
    const result = await this.#rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: this.clientName, version: this.clientVersion },
    });
    await this.#post({ jsonrpc: "2.0", method: "notifications/initialized" });
    this.serverInfo = result?.serverInfo ?? null;
    return result;
  }

  listTools() {
    return this.#rpc("tools/list", {}).then((r) => r?.tools ?? []);
  }

  async callTool(name, args = {}) {
    const result = await this.#rpc("tools/call", { name, arguments: args });
    const text = result?.content?.find((c) => c.type === "text")?.text;
    let parsed = null;
    try { parsed = text ? JSON.parse(text) : null; } catch { /* keep raw text */ }
    return { raw: result, text, json: parsed };
  }
}

/** Parse either a JSON MCP response or an SSE stream of `data:` frames. */
export function parseMcpBody(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  const messages = [];
  for (const line of trimmed.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (!payload) continue;
    try { messages.push(JSON.parse(payload)); } catch { /* ignore keep-alives */ }
  }
  return messages.length ? messages[messages.length - 1] : null;
}
