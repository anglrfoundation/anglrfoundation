// The newest blocks on Pearl.
//   node examples/latest-blocks.mjs
import { pearl } from './pearl.mjs';

const { blocks } = await pearl('/blocks?limit=5');
for (const b of blocks) {
  const minutes = Math.round((Date.now() - new Date(b.blockTime)) / 60_000);
  console.log(`${b.height}  ${b.txCount} transactions  ${minutes} min ago  ${b.hash.slice(0, 16)}...`);
}
