# Ordinals

**Ordinals is the NFT standard of Pearl.** Who owns a piece, its number, its picture, its price and its collection's royalty are kept by the chain itself. Each piece is a taproot coin that nobody holds a key to: only the standard's scripts can spend it, and they allow only what the rules allow. A transaction that breaks a rule is invalid, and no node accepts it.

Ordinals is not open yet. These pages say how it works; the full specification and its test data will be published here when it opens, and details may change until then.

## The parts of a collection

| Part | What it is |
| --- | --- |
| The collection | The transaction that creates the collection. Its txid is the collection's id. |
| A piece's number | A number the chain counts, from 0. It is never given twice. |
| Its owner | The owner's key, 32 bytes in the piece's state |
| Its description | The SHA-256 of a description that is itself on the chain, and so is the picture |
| Sending it | **Move**: a transaction the owner signs |
| Selling it | A price in the piece's state. Whoever pays it takes the piece. |
| The creator's royalty | A royalty the script of a sale demands |

## The state of a piece

A piece lives at **output 0** of the transaction that last touched it, on 660 grain. **Output 1** holds the hash of its state: 75 bytes that say everything about it. Numbers are least significant byte first. In the mint itself the hash covers two things more, in front of these: the collection's own script, 34 bytes, and the lane's next number, 3 bytes.

| Bytes | Field | What it is |
| --- | --- | --- |
| 3 | `id` | The piece's number |
| 32 | `fingerprint` | SHA-256 of its [description](#collections-and-minting) |
| 32 | `owner` | The key inside the owner's `prl1p…` address |
| 8 | `price` | In grain. 0 means it is not for sale. |

Pass `collectionScript` only for a piece still on the coin its mint made. The answer is an `OP_RETURN` of 32 bytes.

`The script of output 1`

```js
const bytes = (hex) => Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

async function stateScript({ id, fingerprint, owner, price }, collectionScript = '') {
  const number = (n) => [n & 255, (n >> 8) & 255, n >> 16];
  const grain = new Uint8Array(new BigUint64Array([BigInt(price)]).buffer);
  const minted = collectionScript ? [...bytes(collectionScript), ...number(id + 1)] : [];
  const state = [...minted, ...number(id), ...bytes(fingerprint), ...bytes(owner), ...grain];
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(state));
  return '6a20' + hex(new Uint8Array(hash));
}
```

## How the scripts keep the rules

They are [built with OP_CAT](op-cat-tokens.md): each script reads the transaction spending it and insists on its outputs. A piece can only be spent into the same piece again, with the same number and fingerprint. The spender must also show the two transactions behind it, so a coin made to look like a piece, with no real history, cannot move or be sold.

An index is for finding things: search, traits, history. It decides nothing about who owns what, and anyone can [check it against the chain](#reading-and-checking).

## Collections and minting

A collection is made by one transaction. It carries a JSON file with the terms, and opens one or more **lanes** to mint from. The terms cannot be changed afterwards, by its creator or anyone else; the creator can only close a lane early.

**A collection**

```json
{
  "p": "ordinals",
  "op": "collection",
  "name": "Shells",
  "text": "Sixteen shells, some rare",
  "creator": "f89aae15c646d1a83270a69c1533819f3fc215299fdf52cb2971e5b0030ebd77",
  "payout": "f89aae15c646d1a83270a69c1533819f3fc215299fdf52cb2971e5b0030ebd77",
  "royalty": 50,
  "pieces": {
    "root": "7e04426f47d17af90bc1433f11da07468176ab475a988f2d188968a54e1a064c",
    "depth": 4,
    "files": []
  },
  "lanes": [
    { "to": 6, "for": "list", "price": "50000000", "fixed": true,
      "list": { "root": "1e5ac80b75377c0e495c86951b282ea24c352697aa64725fca02dce8997133dd", "depth": 1, "files": [] } },
    { "to": 12, "for": "open", "price": "100000000", "fixed": true },
    { "to": 16, "for": "creator", "price": "0" }
  ]
}
```

**A piece**

```json
{"p":"ordinals","op":"piece","name":"Shell 6","text":"Number 6 of 16.","traits":[["Tide","Low"],["Size","3"]],"media":{"type":"image/svg+xml","sha256":"8c909aa76ca9d05a8f2ce69582204e063cd91ec77094f8b420487a5a91d7fd72"}}
```

| Field | Rule |
| --- | --- |
| `name`, `text` | 1 to 64 characters, and up to 2,000. A name is not an identity: two collections may share one, and the txid tells them apart. |
| `creator` | The key that signs the creator's own mints and can close a lane early |
| `payout` | The key that receives mint prices and royalties |
| `royalty` | 0 to 100, in tenths of a percent: `50` is 5%, and 10% is the most |
| `pieces` | Optional. The root of a hash tree over every piece's fingerprint, by number |
| `lanes` | 1 to 7 of them, as below |

### Lanes

A lane is a coin that counts. Each mint spends it and puts it back with the next number, so no number is used twice and there are never more pieces than the lanes allow. A lane runs from where the one before it stopped up to its `to`, which is not included.

- **`for`.** **open**: anybody mints. **list**: only addresses on a list fixed by its hash, each signing for itself. **creator**: only the creator.
- **`price`.** Grain for each piece, paid straight to `payout` in the mint itself. `"0"` is free.
- **`start`.** Optional. The block height the lane opens at.
- **`fixed`.** `true`: each number gets the fingerprint set for it in `pieces`. The pictures can stay hidden until after the mint, and still nobody can swap them.

### A mint

**One piece, one transaction**

| Place | What it is |
| --- | --- |
| Input 0 | The lane |
| Inputs 1 and on | PEARL from the minter |
| Output 0 | The piece. 660 grain |
| Output 1 | Its state. Number, fingerprint, owner, price 0, the next number |
| Output 2 | The lane. With the next number |
| Output 3 | The mint price. To the payout; left out when the lane is free |
| More outputs | Change |

No server takes part: the buyer's wallet builds the mint from the chain. A lane can mint 25 pieces a block, and lanes do not wait for each other, so a collection that expects a crowd should have several.

### Descriptions and pictures

A piece's fingerprint is the SHA-256 of its description, the second file above. Only `name` is required besides `p` and `op`; it takes up to 64 traits, and `media` names the picture by its own SHA-256. Both files are inscribed on Pearl with the marker `ordinals`, whole, up to about 390 KB each. There is no link to a file elsewhere, and a piece's name, traits and picture are final once it is minted.

## Owning and trading

Every action on a piece spends it at input 0. The script that runs decides what the outputs must be:

| Action | Who signs | What the script demands |
| --- | --- | --- |
| **Send** | The owner | The same piece, with a new owner |
| **List**, change or remove a price | The owner | The same piece and owner, with the new price |
| **Buy** | Nobody but the buyer, for their own PEARL | The price to the owner, the royalty to `payout`, and the piece to the buyer with its price cleared |
| **Burn** | The owner | The piece is gone, for good. Its number is not used again. |

**Buying**

| Place | What it is |
| --- | --- |
| Input 0 | The piece. Its state says the price |
| Inputs 1 and on | PEARL from the buyer |
| Output 0 | The piece. 660 grain |
| Output 1 | Its state. The buyer is the owner, price 0 |
| Output 2 | The price. To the seller, in full |
| Output 3 | The royalty. To the payout, on top of the price |
| More outputs | Change |

A listing is on the chain, not on a marketplace. Any site can show it, the buyer pays the seller directly, and the seller need not be there. It all happens or none of it does.

### Offers

An offer is PEARL set aside in a coin of its own, with two ways out: to the owner of a piece that fits, in the same transaction that brings the piece to the bidder, or back to the bidder at any time. It can be for:

- **any piece** of a collection,
- **one piece**, by its number,
- **a trait**: a list of numbers, fixed by its hash.

The bidder signs once and can then be offline. No marketplace holds the money or has to be trusted to pick the right piece: the script checks it. The royalty and the network fee come out of what the seller receives.

### What to know before building on it

- **Royalties hold for sales, not for gifts.** Sending is free of royalty, so two people can still settle in private and call it a gift.
- **One transaction moves one piece.** A wallet can buy several with one approval, each in a transaction of its own.
- **Prices and offers have no end date.** Ending one costs a small transaction.
- **A lane cannot limit one person.** A list says who may mint, not how many each, and one person can hold many addresses.
- **An owner can be a script** in place of a key: a shared wallet, or an escrow. Such a piece must not be given a price.
- **No fee for a marketplace** is part of the standard.

## Reading and checking

To follow Ordinals, a reader keeps the lanes, the pieces and the offers by the coin each one stands on, and goes through the blocks in order. It never has to judge a price, a royalty or a signature: a transaction that broke those rules would not be in a block.

### Checking one piece without an index

Three transactions are enough: the collection's creation, the one that made the piece's coin, and the one that coin came from. With any node:

1. Work out the collection's scripts from its creation. They give one address, the same for all of its pieces.
2. See that the piece's transaction pays that address at output 0, and that its input 0 spends a coin of the same collection: the piece before, or one of the lanes.
3. Read the state it was made with, and see that it hashes to output 1.
4. Ask the node whether output 0 is still unspent.

`tx` and `unspent` come from your node, by `getrawtransaction` and `gettxout`. `stateScript()` is under [The state of a piece](#the-state-of-a-piece).

`Steps 3 and 4`

```js
async function holds({ tx, unspent, collectionScript, piece, justMinted }) {
  const [coin, state] = tx.vout;
  return coin.scriptPubKey.hex === collectionScript
    && state.scriptPubKey.hex === await stateScript(piece, justMinted ? collectionScript : '')
    && unspent !== null;
}
```

Without step 2 this proves nothing: anyone can pay a coin to a collection's address. Such a coin is not a piece, and can never be spent.

The calls for Ordinals on the Chain API and in the wallet will be listed here when the standard opens.

### Collections from the first draft

Two collections on Pearl were made by an earlier draft, before the scripts. They stay as they are, and these calls of the [Chain API](chain-api.md) read them. A collection's `id` is the inscription id of its deploy.

| Call | Answers |
| --- | --- |
| `GET /collections?limit=&offset=` | `collections[]`, newest first: `id`, `slug`, `name`, `max`, `description`, `royaltyBps`, `creator`, `blockHeight`, `items`, `owners`, `transfers`, `state` |
| `GET /collections/{id}` | The deploy, and `members[]` in order: `id`, `index`, `contentType`, `byteLength`, and the address and output each was minted to; `memberCount`, `overCap`, `endedBecause`, `currentOutpoint` |
| `GET /collections/{id}/owners` | Who holds the items now: `owners[]` with `rank`, `address`, `items`, `share` |
| `GET /collections/{id}/activity` | `activity[]`, newest first: `kind` is `deploy`, `mint` or `transfer`, with `txid`, `blockHeight`, `address` |
| `GET /inscriptions/{id}/content` | An item's bytes: `contentType`, `byteLength`, `bodyBase64` |

```sh
curl https://index.anglr.fun/api/collections/f1289213ef328563eac26310563a2caf9bdbb290ac407e40de655859c6b7f516:i0:n0
```

---

[All guides](README.md) · [Back to the front page](../README.md)
