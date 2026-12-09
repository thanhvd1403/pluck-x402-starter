/** `key=value` argv pairs -> plain object. Flags like --post are ignored. */
export function kv(args) {
  const out = {};
  for (const a of args) {
    if (a.startsWith("--")) continue;
    const i = a.indexOf("=");
    if (i < 0) throw new Error(`expected key=value, got "${a}"`);
    out[a.slice(0, i)] = a.slice(i + 1);
  }
  return out;
}
