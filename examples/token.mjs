// A PRL-20 token: its supply, its largest holders, and the deploy as it stands on the chain.
//   node examples/token.mjs prls
import { pearl } from './pearl.mjs';

const tick = (process.argv[2] ?? 'prls').toLowerCase();
const token = await pearl(`/tokens/${encodeURIComponent(tick)}`);
console.log(`${token.tick}: ${token.minted} of ${token.maxSupply} minted (${token.progress}%), ${token.mints} mints`);

const { holders, total } = await pearl(`/tokens/${encodeURIComponent(tick)}/holders?limit=5`);
console.log(`\n${total} holders. The largest:`);
for (const h of holders) console.log(`  ${h.rank}. ${h.address}  ${h.amount}  ${h.share}%`);

// The token is an inscription: read it back and see for yourself.
const { bodyBase64 } = await pearl(`/inscriptions/${token.deployId}/content`);
console.log('\nInscribed as', atob(bodyBase64));
