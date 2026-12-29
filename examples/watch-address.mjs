// Tells you when an address is paid.
//   node examples/watch-address.mjs prl1p...
import { pearl, toPearl } from './pearl.mjs';

const address = process.argv[2];
if (!address) { console.error('Give an address: node examples/watch-address.mjs prl1p...'); process.exit(1); }

const { balanceGrain } = await pearl(`/addresses/${address}/overview`);
console.log(`${address} holds ${toPearl(balanceGrain)} PEARL. Watching.`);

const seen = new Set((await pearl(`/addresses/${address}/history?limit=50`)).history.map((h) => h.txid));
for (;;) {
  await new Promise((r) => setTimeout(r, 20_000));                // a block comes every few minutes
  try {
    const { history } = await pearl(`/addresses/${address}/history?limit=50`);
    for (const h of history.filter((x) => !seen.has(x.txid)).reverse()) {
      seen.add(h.txid);
      if (h.direction === 'received') console.log(`+${toPearl(h.grain)} PEARL in block ${h.blockHeight}: ${h.txid}`);
    }
  } catch (err) {
    console.error(`${err.message}. Trying again.`);
  }
}
