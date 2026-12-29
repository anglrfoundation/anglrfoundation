# PRL-20 tokens

## The PRL-20 standard

A PRL-20 token is nothing but inscriptions: small pieces of JSON written into Pearl transactions, and a rule for reading them in order. There is no contract and no token account on the chain. Whoever reads the chain by the same rule arrives at the same balances.

### The envelope

An inscription is carried in a taproot script that is revealed when its output is spent. The script is a signature check followed by a branch that never runs, which holds the data:

`Leaf script`

```sh
PUSH 32 bytes         # the owner's x-only public key
OP_CHECKSIG
OP_FALSE
OP_IF
  PUSH "prl-20"             # the marker
  PUSH "application/json"   # the content type
  OP_0                      # the separator: the opcode itself, not a pushed zero byte
  PUSH body                 # the JSON, in pushes of at most 520 bytes
OP_ENDIF
```

- **Two transactions.** A *commit* pays to the taproot address made from that script; a *reveal* spends it by the script path, which puts the script, and so the JSON, on the chain. Pearl relays the pair back to back.
- **Leaf version `0xc0`**, and an annex, if there is one, is ignored.
- **Where it lands.** When every envelope in a transaction is `prl-20`, they all belong to **output 0** of the reveal. Otherwise envelope *n* belongs to output *n*.
- **Its id** is `txid:iINPUT:nENVELOPE`, for example `4766da08...33cb:i0:n0`.
- **The separator must be the opcode.** A pushed zero byte is valid on the chain and ignored by every indexer: the transaction confirms and nothing is credited.
- **Postage.** The reveal's output must hold at least 330 grain, the dust limit; our tools put 660 on it.

### The three operations

**deploy**

```json
{ "p": "prl-20", "op": "deploy", "tick": "kelpy", "max": "21000000", "lim": "1000", "dec": "8" }
```

**mint**

```json
{ "p": "prl-20", "op": "mint", "tick": "kelpy", "amt": "1000" }
```

**transfer**

```json
{ "p": "prl-20", "op": "transfer", "tick": "kelpy", "amt": "400" }
```

| Field | In | Rule |
| --- | --- | --- |
| `p` | all | Always `prl-20`. |
| `op` | all | `deploy`, `mint` or `transfer`. Anything else is not a PRL-20 operation. |
| `tick` | all | The ticker. Compared trimmed and in lower case: `KELPY` and `kelpy` are one token. Our tools write 1 to 16 of `a-z` and `0-9`. |
| `max` | deploy | Total supply, above zero. |
| `lim` | deploy | The most one mint may create. Left out, it equals `max`. |
| `dec` | deploy | Decimals, `8` by default. Recorded, but amounts on the chain are whole numbers. |
| `amt` | mint, transfer | How many tokens. |

- **Amounts are strings of digits**, 1 to 38 of them. A whole JSON number is read too. `"1.5"`, `"1e3"`, `"-1"` and `"0x3e8"` are not amounts, and the operation is ignored.
- **A deploy has exactly those six fields.** The reference indexer rejects a deploy with any other field, so nothing else can ride in it. What the launchpad adds travels in a second envelope beside it: see [How a launch works](launchpad.md#how-a-launch-works).

Reading one back from the chain:

```js
const API = 'https://index.anglr.fun/api';
const id = '4766da0821b16075bb28a8adc8ce9cee6f8a4cde97ac4cc617761d89deea33cb:i0:n0';
const { contentType, bodyBase64 } = await fetch(`${API}/inscriptions/${id}/content`).then((r) => r.json());
const op = JSON.parse(atob(bodyBase64));       // { p: 'prl-20', op: 'deploy', tick: 'prls', ... }
```

```sh
curl https://index.anglr.fun/api/inscriptions/4766da0821b16075bb28a8adc8ce9cee6f8a4cde97ac4cc617761d89deea33cb:i0:n0/content
```

## How PRL-20 is indexed

Operations are read in chain order: by block, then by position in the block. Each one either counts or is refused whole; nothing is trimmed to fit.

| Operation | Counts when | Otherwise |
| --- | --- | --- |
| `deploy` | It is the first deploy of that ticker, and `max` is above zero. | A later deploy of the same ticker does nothing. |
| `mint` | The token exists, `amt` is at most `lim`, and `minted + amt` is at most `max`. The tokens go to the address of the output the inscription landed on. | `OVER_MINT_LIMIT`, `SUPPLY_EXHAUSTED`, `UNKNOWN_TOKEN`, `NO_OWNER_OUTPUT`. A smaller mint can still fit after a refused one. |
| `transfer` | The inscribing address holds at least `amt` at that moment. | `INSUFFICIENT_BALANCE`. It is never retried when the balance arrives later. |

### A transfer is two transactions

1. **Inscribe it.** The holder inscribes a `transfer` to their own address. That amount leaves their available balance and becomes a **lot**, held by the output the inscription landed on.
2. **Spend the lot.** Whoever receives **output 0** of the transaction that spends that output receives the tokens.

So a balance has two parts, and the API gives both: `available`, which can be minted into, listed or made into a lot, and `transferable`, the lots waiting to be spent. A transfer inscription alone proves nothing; the lot counts only if the balance was there when it was inscribed.

- **Spend a lot with the recipient at output 0.** A spend with no output 0 destroys the tokens.
- **One lot per transaction.** Our wallet and tools never spend two lots in one transaction, and refuse to build one.
- **A lot is an ordinary output** to every wallet that does not know PRL-20, which will spend it as change and send the tokens wherever its output 0 goes. Ask the API which outputs are safe: `/addresses/{address}/utxos` marks them `spendable`.
- **No confirmation wait.** The chain index follows the node's tip. On a reorganisation it rolls back to the fork, up to 100 blocks, and reads forward again.

Every refusal is kept, with its reason:

```sh
curl 'https://index.anglr.fun/api/tokens/prls/refused?limit=1'
```

**Response**

```json
{
  "tick": "prls",
  "refused": [
    {
      "txid": "6f61b66010f8b11105f5b104372005cc6acb56b8f610809a68fe80b60338fe38",
      "inscriptionId": "6f61b66010f8b11105f5b104372005cc6acb56b8f610809a68fe80b60338fe38:i0:n0",
      "blockHeight": 131265,
      "tick": "prls",
      "op": "mint",
      "address": "prl1peg9p2wksj8kvsqk8ddt4yd32vlhymkkykvvwm9k74feg6j93845shqflzc",
      "amount": "100000",
      "reason": "SUPPLY_EXHAUSTED",
      "limit": null,
      "remaining": "0",
      "available": null
    }
  ],
  "total": 2282,
  "limit": 1,
  "offset": 0,
  "hasNext": true
}
```

Launchpad tokens are read by the launchpad's own index as well, which counts a mint only when it paid what the token's launch asked: see [How a launch works](launchpad.md#how-a-launch-works).

## Reading tokens

On the [Chain API](chain-api.md), at `https://index.anglr.fun/api`. Token amounts are strings of whole tokens.

| Call | Answers |
| --- | --- |
| `GET /tokens?limit=&offset=` | `tokens[]`: `tick`, `maxSupply`, `mintLimit`, `decimals`, `deployHeight`, `deployer`, `mintOperations`, `transferOperations`, `hasLaunchpadConfig`, `logoInscriptionId` |
| `GET /tokens/{tick}` | The deploy, and the supply: `minted`, `remaining`, `progress`, `complete`, `completedHeight`, `holders`, `mints`, `rejectedMints`, `transfers`, `launchpadConfig` |
| `GET /tokens/{tick}/holders` | `holders[]`: `rank`, `address`, `amount`, `share`; and `heldTotal` |
| `GET /tokens/{tick}/operations` | `operations[]`: `id`, `op`, `amount`, `txid`, `blockHeight`, `address`; newest first |
| `GET /tokens/{tick}/refused` | Operations that did not count, each with its `reason` |
| `GET /addresses/{address}/balances` | `prl` (PEARL, as a decimal string), `tokens`, and `holdings`: per ticker `available`, `transferable`, `overall` |
| `GET /addresses/{address}/transfer-lots` | `transferLots[]`: `tick`, `amount`, `currentOutpoint`, `inscriptionId`, `status` |
| `GET /addresses/{address}/refused` | That address's operations that did not count |
| `GET /inscriptions/{id}` | One inscription: `marker`, `contentType`, `byteLength`, where it was made and where it is now |
| `GET /inscriptions/{id}/content` | `contentType`, `byteLength`, `bodyBase64` |

### `GET /tokens/{tick}`

One token: what its deploy said, and how far its mint has come. `progress` is a percentage. `rejectedMints` counts mints that were refused.

```sh
curl https://index.anglr.fun/api/tokens/prls
```

```js
const t = await fetch('https://index.anglr.fun/api/tokens/prls').then((r) => r.json());
const left = BigInt(t.remaining);                 // amounts are strings: use BigInt
console.log(t.complete ? 'minted out' : `${left} of ${t.maxSupply} left`);
```

**Response**

```json
{
  "tick": "prls",
  "maxSupply": "2100000000",
  "mintLimit": "100000",
  "decimals": 18,
  "deployId": "4766da0821b16075bb28a8adc8ce9cee6f8a4cde97ac4cc617761d89deea33cb:i0:n0",
  "deployHeight": 57216,
  "deployer": "prl1py9t5fyyqp35sxz2h8xctqhfudfc6gu87kx2rscn84wyv2gw0nkts9qfnf7",
  "minted": "2100000000",
  "mints": 21000,
  "rejectedMints": 2282,
  "remaining": "0",
  "progress": 100,
  "complete": true,
  "completedHeight": 59867
}
```

### `GET /tokens/{tick}/holders`

Holders by amount, largest first. `share` is a percentage of what is held.

```sh
curl 'https://index.anglr.fun/api/tokens/prls/holders?limit=5'
```

```js
const { holders, total } = await fetch('https://index.anglr.fun/api/tokens/prls/holders?limit=5').then((r) => r.json());
for (const h of holders) console.log(h.rank, h.address, h.amount, `${h.share}%`);
```

### `GET /addresses/{address}/balances`

Everything an address holds. To know what it can send right now, read `holdings[tick].available`; `transferable` is already set apart in lots.

```sh
curl https://index.anglr.fun/api/addresses/prl1pda85tltxvsyge8zpcldpspvaelfphycx5m633pzdwjuzx7mddh8qgdje4d/balances
```

**Response**

```json
{
  "address": "prl1pda85tltxvsyge8zpcldpspvaelfphycx5m633pzdwjuzx7mddh8qgdje4d",
  "prl": "1.31773667",
  "tokens": { "ponscat": "10000" },
  "holdings": {
    "ponscat": { "available": "10000", "transferable": "0", "overall": "10000" }
  }
}
```

---

[All guides](README.md) · [Back to the front page](../README.md)
