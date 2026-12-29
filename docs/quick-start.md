# Quick start

A page that finds the wallet, connects, reads a balance and asks for a mint. Nothing to install: the wallet is already on the page, and the two APIs answer any origin.

## 1. Find the wallet

```js
const anglr = window.anglr?.isAnglrWallet ? window.anglr : null;
if (!anglr) throw new Error('Install Anglr Wallet');
```

## 2. Connect, from a button press

```js
const { accounts } = await anglr.requestAccounts();
const address = accounts[0];
```

**Response**

```json
{ "accounts": ["prl1pda85tltxvsyge8zpcldpspvaelfphycx5m633pzdwjuzx7mddh8qgdje4d"] }
```

## 3. Read what the address holds

```js
const API = 'https://index.anglr.fun/api';
const held = await fetch(`${API}/addresses/${address}/balances`).then((r) => r.json());
console.log(held.prl, held.tokens);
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

## 4. Ask for a mint

The page names the token and how many mints. The wallet reads the price from the launchpad, shows the user what leaves and what arrives, and sends the transaction only when they approve. If they say no, the call rejects with `REJECTED`.

```js
try {
  const done = await anglr.mint({ tick: 'ponscat', count: 2 });
  console.log(`minted ${done.amount} ${done.tick} in ${done.txid}`);
} catch (err) {
  if (err.code !== 'REJECTED') throw err;
}
```

**Response**

```json
{
  "txid": "5d0c6c0f8a3b1e7a4b0f2f4c7b1f0c7e9a6d3b2c1f0e9d8c7b6a5f4e3d2c1b0a",
  "commitTxid": "0a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f9",
  "tick": "ponscat",
  "count": 2,
  "amount": "20000",
  "feeGrain": "20000000"
}
```

Next: every call the wallet takes is under [Wallet API](wallet-api.md#connect-and-read-accounts).

## Pearl in brief

- **Coin.** PEARL. Its smallest unit is the grain: 1 PEARL = 100,000,000 grain.
- **Addresses.** Written in bech32m with the prefix `prl`. A wallet's address is taproot and starts `prl1p` on mainnet. Pearl also has pay-to-Merkle-root addresses, which start `prl1z`.
- **Blocks.** A block every few minutes; about three minutes on average lately. The wallet and the Explorer measure the pace from recent blocks.
- **Network.** Anglr Wallet and Pearl Explorer work on Pearl mainnet.

---

[All guides](README.md) · [Back to the front page](../README.md)
