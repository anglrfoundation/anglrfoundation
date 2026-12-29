// A small client for the Chain API. No packages: it runs in Node 18+ and in a page.

export const API = 'https://index.anglr.fun/api';

/** One GET. Throws an Error that carries the API's own `code` when it refuses. */
export async function pearl(path) {
  const res = await fetch(API + path, { signal: AbortSignal.timeout(10_000) });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body.message ?? res.statusText), { code: body.error, status: res.status });
  return body;
}

/** Grain, as the API writes it, to PEARL: "250000000" is "2.5". */
export function toPearl(grain) {
  const g = BigInt(grain), sign = g < 0n ? '-' : '', a = g < 0n ? -g : g;
  const part = String(a % 100_000_000n).padStart(8, '0').replace(/0+$/, '');
  return `${sign}${a / 100_000_000n}${part ? `.${part}` : ''}`;
}
