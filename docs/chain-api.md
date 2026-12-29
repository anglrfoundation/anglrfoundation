# Chain API

The index that Pearl Explorer and Anglr Wallet read is open to everyone, with no key:

`Base URL`

```http
https://index.anglr.fun/api
```

- **Read-only, except one call.** Everything is `GET`; the one write is `POST /tx/broadcast`.
- **Any origin.** CORS allows every site, so pages can call it directly.
- **Fresh every time.** Answers are sent with `cache-control: no-store`.
- **Amounts are in grain, as strings**, in fields that end in `Grain`: `"20499508108946"` is 204,995.08108946 PEARL.
- **Pages.** Lists take `limit` (50 by default, at most 200) and `offset`, and answer with `hasNext`. Blocks are paged by `before`, a height.
- **Errors** answer `{ ok: false, error, message }`: 400 for a malformed address, id or query; 404 `NOT_FOUND`; 500 `INTERNAL`.
- **Mainnet**, indexed to the node's tip with no wait for confirmations. `confirmations` counts from the indexed height.

A small client: one function for every call, which turns the error shape into a thrown `Error` with the API's own code, and gives up after ten seconds:

```js
const API = 'https://index.anglr.fun/api';

async function pearlApi(path) {
  const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(10_000) });
  const body = await res.json();
  if (!res.ok) {
    const err = new Error(body.message ?? res.statusText);
    throw Object.assign(err, { code: body.error, status: res.status });
  }
  return body;
}

const health = await pearlApi('/health');
const { blocks } = await pearlApi('/blocks?limit=1');        // the newest block
console.log(health.indexedHeight === blocks[0].height);      // true, unless a block landed in between
```

```sh
curl https://index.anglr.fun/api/health
```

**Response**

```json
{
  "ok": true,
  "service": "pearl-chainindex",
  "chain": "pearl-mainnet",
  "readOnly": true,
  "indexedHeight": 158161,
  "blocksStored": 158162,
  "inscriptions": 31001,
  "outputs": 22770680,
  "unspentOutputs": 2550317,
  "approximate": ["outputs", "unspentOutputs"],
  "lastSyncedAt": "2026-12-17T07:49:41.130Z"
}
```

An error, for comparison: a block that does not exist yet.

```sh
curl -i https://index.anglr.fun/api/blocks/99999999
```

**Response**

```http
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: *
Cache-Control: no-store
Content-Type: application/json; charset=utf-8

{"ok":false,"error":"NOT_FOUND","message":"no such block"}
```

## Endpoints

| Call | Answers |
| --- | --- |
| `GET /health` | `indexedHeight`, `blocksStored`, `inscriptions`, `unspentOutputs`, `lastSyncedAt` |
| `GET /blocks?limit=&before=` | `blocks[]`: `height`, `hash`, `prevHash`, `txCount`, `blockTime`; newest first |
| `GET /blocks/{height}` | The block, and `transactions[]`: `txid`, `txIndex`, `outputs`, `valueGrain`, `coinbase`, `inscriptions` |
| `GET /tx/{txid}` | `blockHeight`, `confirmations`, `feeGrain`, `valueInGrain`, `valueOutGrain`, `inputs[]`, `outputs[]` (each with `address`, `valueGrain`, `spentBy`) |
| `GET /tx/{txid}/status` | `status`: `confirmed` (with `confirmations`), `pending`, or `unknown` |
| `GET /transactions?kind=` | Recent transactions: `kind` is `transfer`, `inscribe`, `move` or `coinbase`; covers the last 1,200 blocks |
| `GET /addresses/{address}/overview` | `balanceGrain`, `receivedGrain`, `sentGrain`, `outputs`, `unspentOutputs`, `firstHeight`, `lastHeight` |
| `GET /addresses/{address}/history` | `history[]`: `txid`, `direction` (`received` or `sent`), `grain`, `blockHeight`, `confirmations` |
| `GET /addresses/{address}/utxos` | `utxos[]`: `txid`, `vout`, `valueGrain`, `confirmations`, `spendable`; outputs that carry an inscription are marked `protected` |
| `GET /search?q=` | `kind`: `block`, `transaction`, `address`, `token`, `inscription` or `none`, with its key |
| `POST /tx/broadcast` | Body `{ "rawHex": "…" }`, a signed transaction up to 400 KB. Answers `{ ok: true, txid }`. At most 20 a minute per caller. |

The endpoints for tokens and collections are under [Reading tokens](prl-20.md#reading-tokens) and [Reading and checking](ordinals.md#reading-and-checking).

### `GET /health`

How far the index has read the chain. It answers as `/indexer/status` too. `outputs` and `unspentOutputs` are estimates, and say so in `approximate`.

```sh
curl https://index.anglr.fun/api/health
```

```js
const health = await fetch('https://index.anglr.fun/api/health').then((r) => r.json());
const { indexedHeight, lastSyncedAt } = health;
```

### `GET /blocks?limit=&before=`

The newest blocks first. Page back with `before`, a height: the answer starts at the block below it.

```sh
curl 'https://index.anglr.fun/api/blocks?limit=5'
curl 'https://index.anglr.fun/api/blocks?limit=5&before=158153'   # 158152 and the four below it
```

```js
const API = 'https://index.anglr.fun/api';
const first = await fetch(`${API}/blocks?limit=5`).then((r) => r.json());
const lowest = first.blocks.at(-1).height;
const next = await fetch(`${API}/blocks?limit=5&before=${lowest}`).then((r) => r.json());
```

### `GET /blocks/{height}`

One block and every transaction in it, in block order; the first is its coinbase.

```sh
curl https://index.anglr.fun/api/blocks/158153
```

```js
const block = await fetch('https://index.anglr.fun/api/blocks/158153').then((r) => r.json());
const [reward, ...rest] = block.transactions;      // reward.coinbase === true
console.log(`${block.txCount} transactions, mined ${block.blockTime}`);
```

### `GET /tx/{txid}`

One transaction: where it was mined, its fee, and every input and output, each output with the transaction that spent it.

```sh
curl https://index.anglr.fun/api/tx/18b5a7ff911f2f2dadff4f78d656f9848557c99ae1f1ca28b9997e2f9c22875f
```

```js
const txid = '18b5a7ff911f2f2dadff4f78d656f9848557c99ae1f1ca28b9997e2f9c22875f';
const t = await fetch(`https://index.anglr.fun/api/tx/${txid}`).then((r) => r.json());
const unspent = t.outputs.filter((o) => o.spentBy === null);
```

### `GET /tx/{txid}/status`

Whether a transaction is in a block. One the index has not read is asked of the node: `pending` if the network has it, `unknown` if nobody does yet.

```sh
curl https://index.anglr.fun/api/tx/18b5a7ff911f2f2dadff4f78d656f9848557c99ae1f1ca28b9997e2f9c22875f/status
```

```js
const txid = '18b5a7ff911f2f2dadff4f78d656f9848557c99ae1f1ca28b9997e2f9c22875f';
const url = `https://index.anglr.fun/api/tx/${txid}/status`;
const { status, confirmations } = await fetch(url).then((r) => r.json());
```

### `GET /transactions?kind=`

Recent transactions of one kind, over the last 1,200 blocks, newest first. Leave `kind` out for all of them. `move` is an inscription changing hands.

```sh
curl 'https://index.anglr.fun/api/transactions?kind=transfer&limit=10'
```

```js
const url = 'https://index.anglr.fun/api/transactions?kind=transfer&limit=10';
const r = await fetch(url).then((res) => res.json());
console.log(r.window, r.hasNext);    // { fromHeight, toHeight }, and whether there is another page
```

### `GET /addresses/{address}/overview`

An address in one answer: its balance, all it has received and sent, and where its first coin came from.

```sh
curl https://index.anglr.fun/api/addresses/prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc/overview
```

```js
const address = 'prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc';
const o = await fetch(`https://index.anglr.fun/api/addresses/${address}/overview`).then((r) => r.json());
const balance = BigInt(o.balanceGrain);
```

### `GET /addresses/{address}/history`

Everything an address has done, newest first, in pages of `limit` from `offset`.

```sh
curl 'https://index.anglr.fun/api/addresses/prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc/history?limit=10&offset=10'
```

```js
const address = 'prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc';
const url = `https://index.anglr.fun/api/addresses/${address}/history?limit=10`;
const { history } = await fetch(url).then((r) => r.json());
const received = history.filter((h) => h.direction === 'received');
```

### `GET /addresses/{address}/utxos`

Every unspent output of an address, all in one answer. Never spend one marked `protected` as PEARL: it carries an inscription.

```sh
curl https://index.anglr.fun/api/addresses/prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc/utxos
```

```js
const address = 'prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc';
const url = `https://index.anglr.fun/api/addresses/${address}/utxos`;
const { utxos } = await fetch(url).then((r) => r.json());
const spendable = utxos.filter((u) => !u.protected);
```

### `GET /search?q=`

What a piece of text names: a height, a transaction id or block hash, an address, a ticker or an inscription id.

```sh
curl 'https://index.anglr.fun/api/search?q=prls'
```

```js
const q = 'prls';
const found = await fetch(`https://index.anglr.fun/api/search?q=${encodeURIComponent(q)}`)
  .then((r) => r.json());
// { kind: 'token', tick: 'prls' }
```

### `POST /tx/broadcast`

Sends a transaction you have already signed to the network. It spends real coins. A refusal by the node comes back as 400 `REJECTED` with the node's reason; sending the same transaction twice is answered `ok`, with `alreadyKnown: true`.

```sh
curl -X POST https://index.anglr.fun/api/tx/broadcast \
  -H 'content-type: application/json' \
  -d "{\"rawHex\":\"$SIGNED_TX_HEX\"}"
```

```js
const res = await fetch('https://index.anglr.fun/api/tx/broadcast', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ rawHex: signedTxHex }),
});
const { ok, txid, error, message } = await res.json();
```

---

[All guides](README.md) · [Back to the front page](../README.md)
