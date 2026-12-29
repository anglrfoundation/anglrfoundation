# Launchpad

## How a launch works

The launchpad adds no contract and holds no tokens or money. A launch is a PRL-20 deploy with a second inscription beside it that states the terms; a mint pays the creator directly, in the mint transaction itself; a trade is two signatures. The launchpad's servers index the chain and keep the order book.

1. **Deploy.** One reveal carries up to three envelopes: the PRL-20 `deploy`, a `prl-lp` config, and the picture.
2. **Mint.** Anyone mints. Each mint transaction pays the creator's price as a plain output, straight to the creator, or it does not count.
3. **Trade.** Holders list tokens on the order book and buyers take a listing whole, straight from the seller.

### What a token is launched with

| Field | Limit | Where it is written |
| --- | --- | --- |
| Ticker | 1 to 16 of `a-z` and `0-9`, not already on Pearl | `tick` in the deploy |
| Supply | A whole number above zero. 21,000,000 by default. | `max` |
| Tokens per mint | Above zero, at most the supply. 1,000 by default. | `lim` |
| Mint price | In PEARL, to 8 places. Zero is a free mint. | `fee` in the config, in grain |
| Description | Optional, up to 512 characters | `desc` in the config |
| Picture | Optional. PNG, JPEG or WebP, up to 100 KB. | Its own inscription, named by `logo` |

All of it is inscribed, so none of it can be changed afterwards. There is no name, no link list and no decimals to choose: the deploy is written with `dec: "8"`.

### The config envelope

The reference PRL-20 indexer rejects a deploy with any extra field, so the launchpad's terms ride in an envelope of their own, marker `prl-lp`, in the same reveal. Other indexers skip it and still register the deploy.

**prl-lp config**

```json
{
  "p": "prl-lp",
  "v": 1,
  "op": "config",
  "tick": "kelpy",
  "fee": "100000000",
  "feeto": "prl1pda85tltxvsyge8zpcldpspvaelfphycx5m633pzdwjuzx7mddh8qgdje4d",
  "logo": "self:2",
  "desc": "A kelp forest, one mint at a time."
}
```

**The reveal**

```sh
envelopes
  0   prl-20          deploy
  1   prl-lp          config
  2   the picture     image/png
output
  0   660 grain       to the creator: the deploy belongs here
```

| Field | Rule |
| --- | --- |
| `fee` | The creator's price for one mint, in grain, as a string. Written only when above zero. |
| `feeto` | The address every mint pays. Required with `fee`. |
| `logo` | An inscription id, or `self:n` for envelope *n* of this same reveal. |
| `desc` | Up to 512 characters. |

A deploy is a launchpad token only if the config is in the same transaction, names the same ticker and the ticker is new to Pearl. Otherwise it is still a PRL-20 token, just not one the launchpad lists or trades.

From a page, all of this is one call, [`deploy()`](wallet-api.md#token-actions). To see what a token was launched with:

```js
const t = await fetch('https://index.anglr.fun/api/tokens/ponscat').then((r) => r.json());
const config = t.launchpadConfig ? JSON.parse(t.launchpadConfig.body) : null;
console.log(config?.fee, config?.feeto);        // the price in grain, and who is paid
```

```sh
curl https://index.anglr.fun/api/tokens/ponscat
```

## The order book

Trades settle on Pearl in one transaction between seller and buyer. The launchpad stores signed listings and serves them; it never holds a key, a token or a coin.

### A listing

1. The seller inscribes a `transfer` to their own address. The tokens are now a [lot](prl-20.md#how-prl-20-is-indexed) on one output.
2. The seller signs that output with `SIGHASH_SINGLE | ANYONECANPAY` (`0x83`). The signature commits to two things only: the lot as input 1, and the price to the seller as output 1.
3. The signature and its terms are posted to the book as a *listing package*. It is plain JSON, not a BIP-174 PSBT.

### The settlement

`A purchase`

```sh
inputs
  0      the buyer's coin
  1      the seller's lot      # signed in advance, 0x83
  2 ..   more of the buyer's coins, if needed
outputs
  0      the lot's postage     # to the buyer: the tokens land here
  1      the price             # to the seller: what the seller's signature commits to
  2 ..   the buyer's change
```

- **Output 0 is the buyer's**, because that is where PRL-20 delivers a spent lot. This is not the layout Bitcoin's Ordinals marketplaces use.
- **Whole lots only.** A listing is taken entire or not at all.
- **The seller cannot be underpaid and the buyer cannot be redirected**: the seller's signature is void unless output 1 pays them the price, and the buyer builds and signs everything else.
- **Check before you sign.** A listing can be served only once its lot is confirmed and credited. Verify the seller's signature and that the lot holds what is claimed (`/addresses/{address}/transfer-lots`) before paying. Anglr Wallet does both and refuses any purchase that would pay a third party.
- **Cancelling.** A signature cannot be taken back, so a listing truly ends only when its lot moves. Cancelling on the book hides it; spending the lot back to yourself ends it.
- **Expiry and auctions.** A listing may carry `expiresAtHeight`. A Dutch auction is a series of signed listings at falling prices, each unlocked at a later block.
- **Offers** are bids signed by the buyer. Accepting one makes a listing of exactly that amount and price, reserved for the bidder.

From a page, use the wallet's [market actions](wallet-api.md#market-actions). To read the book:

```js
const API = 'https://api.anglr.fun/api';
const { listings } = await fetch(`${API}/book?asset=ponscat&limit=20`).then((r) => r.json());
for (const l of listings) {                       // cheapest per token first
  console.log(l.listingId, l.amount, 'for', Number(l.priceGrain) / 1e8, 'PEARL');
}
```

```sh
curl 'https://api.anglr.fun/api/book?asset=ponscat&limit=20'
```

**Listing**

```json
{
  "listingId": 412,
  "asset": "ponscat",
  "lotOutpoint": "1ce4043d6985c023358c3c0dea7b202c47edea51a35ccbc438239def434a7f69:0",
  "amount": "5000",
  "priceGrain": "200000000",
  "pricePerUnit": "40000",
  "sellerScript": "51202017fc3ca98c579103bf8f08ead7c9f671f1289bf7e647e40738b2826fc0fda6",
  "expiresAtHeight": null,
  "createdAt": "2026-12-22T09:14:07.000Z"
}
```

---

[All guides](README.md) · [Back to the front page](../README.md)
