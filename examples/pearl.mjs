export const API = 'https://index.anglr.fun/api';

export async function pearl(path) {
  const res = await fetch(API + path, { signal: AbortSignal.timeout(10_000) });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body.message ?? res.statusText), { code: body.error, status: res.status });
  return body;
}

export function toPearl(grain) {
  const g = BigInt(grain), sign = g < 0n ? '-' : '', a = g < 0n ? -g : g;
  const part = String(a % 100_000_000n).padStart(8, '0').replace(/0+$/, '');
  return `${sign}${a / 100_000_000n}${part ? `.${part}` : ''}`;
}
