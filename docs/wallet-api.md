# Wallet API

Anglr Wallet puts `window.anglr` on every page. A site can connect, read the account it was given, and ask for a mint, a launch, a listing or a purchase. The wallet builds every transaction itself and the user approves it.

[Detect the wallet](#detect-the-wallet) · [Connect and read accounts](#connect-and-read-accounts) · [Token actions](#token-actions) · [Market actions](#market-actions) · [Events](#events) · [Errors](#errors)

## Detect the wallet

Anglr Wallet puts a provider on every https page, and on http pages at `localhost` and `127.0.0.1`, as `window.anglr`. It is in the top frame only, not in iframes, and cannot be overwritten. When it is ready, the wallet fires `anglr#initialized` on `window`.

**detect.js**

```js
function findAnglr(timeoutMs = 1200) {
  if (window.anglr?.isAnglrWallet) return Promise.resolve(window.anglr);
  return new Promise((resolve) => {
    const done = () => resolve(window.anglr?.isAnglrWallet ? window.anglr : null);
    window.addEventListener('anglr#initialized', done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

const anglr = await findAnglr();
if (!anglr) console.log('Anglr Wallet is not installed');
else console.log('Anglr Wallet', anglr.version);
```

**Console**

```js
const a = window.anglr;
a.isAnglrWallet;          // true
a.isPearlWallet;          // true: the mark that sites written for window.pearl look for
a.version;                // '3.0.3'
Object.isFrozen(a);       // true: nothing on the page can change it
typeof a.mint;            // 'function', as is every call in these pages
```

The provider says `isAnglrWallet: true` and its `version`. Check `isAnglrWallet`: other wallets may use similar names. Until version 0.25.50 the wallet answered only as `window.pearl`; it still takes that name too wherever nothing else holds it, but another wallet can, so look for `window.anglr` first.

## Connect and read accounts

Every call on `window.anglr` returns a promise. These four are about the connection itself and take no parameter; the calls that move something are under [Token actions](#token-actions) and [Market actions](#market-actions).

| Method | Parameters | Returns | Description |
| --- | --- | --- | --- |
| `requestAccounts` | `none` | `{ accounts }` | Asks to connect this site. Opens **Connect this site?** if the site is not connected yet, or the lock screen if the wallet is locked; answers at once if it is connected and unlocked. Waits up to five minutes. |
| `getAccounts` | `none` | `{ accounts, locked? }` | What this site may already see. Never opens anything. |
| `getNetwork` | `none` | `{ network }` | The network the wallet is on: `'mainnet'`. |
| `signTransaction` | `any` | `never` | Always rejects with `NOT_SUPPORTED`. |

<img src="../assets/wallet-connect.webp" width="320" alt="Connect this site?, the window requestAccounts opens: the site, the account it will see, Refuse and Connect">

What `requestAccounts` opens, when the site is not yet connected.

`accounts` is an array of Pearl addresses: one when the site is connected and the wallet unlocked, none otherwise.

### `requestAccounts()`

Call it from a button press, not on page load: a prompt on every visit teaches people to dismiss prompts without reading them.

```js
connectButton.addEventListener('click', async () => {
  const { accounts } = await window.anglr.requestAccounts();
  localStorage.setItem('address', accounts[0]);      // remember it for the next visit
  showAccount(accounts[0]);
});
```

**Response**

```json
{
  "accounts": ["prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc"]
}
```

### `getAccounts()`

On a later visit, find out quietly whether the site is still connected.

```js
const now = await window.anglr.getAccounts();
if (now.locked) showLocked();                        // connected; the wallet is locked
else if (now.accounts.length) showAccount(now.accounts[0]);
else showConnectButton();                            // not connected
```

**Response**

```js
{ accounts: ['prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc'] }   // connected, unlocked
{ accounts: [], locked: true }                                                       // connected, locked
{ accounts: [] }                                                                     // not connected
```

### `getNetwork()`

```js
const { network } = await window.anglr.getNetwork();
if (network !== 'mainnet') throw new Error(`this page works on mainnet, not ${network}`);
```

**Response**

```json
{ "network": "mainnet" }
```

### `signTransaction()`

The wallet never signs messages or transactions a site hands it. What a site can ask for are named actions that the wallet builds itself and shows the user before anything is signed: see [Token actions](#token-actions).

```js
try {
  await window.anglr.signTransaction(rawTx);
} catch (err) {
  console.log(err.code, err.message);   // NOT_SUPPORTED signing from a page is not available yet
}
```

## Token actions

An action is a named request: the page says *what*, the wallet works out *how*. A page never passes a transaction, a script or a payee, and the wallet never signs bytes a page wrote. That is why there is no `signPsbt` or `signMessage` here.

- **Connected sites only.** An unconnected site is refused at once with `NOT_CONNECTED`, and no window opens.
- **Every action opens a window** that shows what leaves the account, what arrives and the network fee, with **Refuse** and **Approve**. A locked wallet asks for its password first.
- **The wallet reads the terms itself**, from the launchpad, and reads them again after approval. If they changed in between, nothing is signed and the call rejects with `TERMS_CHANGED`.
- **One request at a time per site.** A second one while a window is open rejects with `BUSY`. A window left unanswered closes after five minutes.
- **Strict parameters.** An unknown parameter is refused with `BAD_REQUEST`, not ignored. Whole numbers are a JavaScript safe integer or a string of digits, never a decimal.
- **Amounts come back as strings.** Token amounts are whole tokens; anything ending in `Grain` is grain, 100,000,000 to the PEARL.

| Method | Parameters | Returns | Description |
| --- | --- | --- | --- |
| `mint` | `{ tick, count? }` | `{ txid, commitTxid, tick, count, amount, feeGrain }` | Mints a launchpad token to the connected account, up to 25 mints in one transaction. |
| `deploy` | `{ tick, max, lim, mintFeeGrain?, logo?, desc? }` | `{ txid, commitTxid, tick, registered, logo }` | Launches a token on the launchpad, with the connected account as its creator. |

### `mint({ tick, count })`

| Parameter | Type | Rule |
| --- | --- | --- |
| `tick` | string | The ticker, lower case: 1 to 16 of `a-z` and `0-9`. |
| `count` | integer, optional | How many mints, 1 to 25. One by default. Each mint gives the token's per-mint amount. |

The window is titled **Mint TICK?** and shows **You receive**, **You pay**, **Network fee** and **Total**. In the answer, `amount` is the tokens minted and `feeGrain` what the mint itself cost, without the network fee. `commitTxid` and `txid` are the two transactions of the inscription; the mint counts once `txid` is in a block.

```js
const done = await window.anglr.mint({ tick: 'ponscat', count: 5 });
```

**Errors**

```js
// err.code, and what to tell the user
'SUPPLY_EXHAUSTED'        // fully minted, or fewer tokens left than this many mints
'TERMS_CHANGED'           // the price moved after they approved; ask again
'INSUFFICIENT_SPENDABLE'  // not enough PEARL for the payments and the network fee
'NOT_TRADEABLE'           // the ticker is not a launchpad token
```

### `deploy({ tick, max, lim, ... })`

| Parameter | Type | Rule |
| --- | --- | --- |
| `tick` | string | 1 to 16 of `a-z` and `0-9`. Refused with `TICKER_TAKEN` if it exists. |
| `max` | whole number | Total supply, above zero. |
| `lim` | whole number | Tokens per mint, above zero and at most `max`. |
| `mintFeeGrain` | whole number, optional | The creator's price for one mint, in grain. Zero by default: a free mint. |
| `logo` | string, optional | A PNG, JPEG or WebP as base64, without a `data:` prefix, at most 100 KB. Never SVG. |
| `desc` | string, optional | Up to 512 characters. Inscribed with the token, so it cannot be edited later. |

The mint price is always paid to the connected account: a page cannot name another payee. The window is titled **Deploy TICK?** and shows the supply, what each mint gives, what it costs, and the description word for word. In the answer, `registered` says whether the launchpad has already listed the token; if it is `false` the launchpad picks the token up from the chain by itself.

```js
const launched = await window.anglr.deploy({
  tick: 'kelpy',
  max: '21000000',
  lim: '1000',
  mintFeeGrain: '100000000',                    // 1 PEARL a mint, paid to this account
  desc: 'A kelp forest, one mint at a time.',
});
```

**Response**

```json
{
  "txid": "2709b29fce00769b93f84897a4e093b51f54ad524b7ddceae53f4eeaff184db6",
  "commitTxid": "9c1d3f0b7a2e4c6d8f0a1b3c5d7e9f1a2b4c6d8e0f1a3b5c7d9e1f2a4b6c8d0e",
  "tick": "kelpy",
  "registered": true,
  "logo": false
}
```

**Errors**

```js
'TICKER_TAKEN'      // the ticker already exists on Pearl
'DEPLOY_IN_FLIGHT'  // this wallet sent a deploy of that ticker in the last 15 minutes
'TERMS_DIFFER'      // the cost rose since the window opened
'WOULD_NOT_INDEX'   // the wallet checked its own bytes and they would not count; nothing was sent
```

What these two write to the chain, byte for byte, is under [PRL-20](prl-20.md#the-prl-20-standard) and [How a launch works](launchpad.md#how-a-launch-works).

## Market actions

Listings and offers for launchpad tokens, on the launchpad's order book. The same rules apply as for [token actions](#token-actions). Prices are for the whole amount, in grain, and the proceeds of a sale always go to the connected account.

| Method | Parameters | Returns | Description |
| --- | --- | --- | --- |
| `list` | `{ tick, amount, priceGrain, expiresInHours?, auction? }` | `{ txid, commitTxid, lotOutpoint, tick, amount, priceGrain, state, reusedLot }` | Puts `amount` tokens up for sale at `priceGrain` for the lot. |
| `buy` | `{ listingId }` | `{ txid, listingId, tick, amount, spentGrain }` | Buys one listing whole. |
| `cancelListing` | `{ listingId }` | `{ txid, listingId, tick, amount }` | Takes the account's own listing down and moves the tokens back to it. |
| `makeOffer` | `{ tick, amount, priceGrain, expiresInHours }` | `{ offerId, expiresAtHeight }` | A signed bid. Nothing is paid unless a holder accepts it. |
| `cancelOffer` | `{ offerId }` | `{ offerId, cancelled }` | Withdraws the account's own offer. |
| `acceptOffer` | `{ offerId }` | As `list` | Lists exactly the offer's amount at its price, reserved for the bidder. |

### `list({ tick, amount, priceGrain })`

| Parameter | Type | Rule |
| --- | --- | --- |
| `tick` | string | A launchpad token the account holds. |
| `amount` | whole number | Tokens to sell. Sold as one lot: a buyer takes all of it or none. |
| `priceGrain` | whole number | Price of the whole lot, at least 330 grain. |
| `expiresInHours` | integer, optional | 0 to 2160. Zero, the default, never expires. |
| `auction` | object, optional | `{ endPriceGrain, durationHours, steps }`: a Dutch auction that falls from `priceGrain` to `endPriceGrain` over 1 to 2160 hours in 2 to 48 steps. |

Listing takes one transaction: the tokens are set apart as a lot (see [transfers](prl-20.md#how-prl-20-is-indexed)). `state` is `confirming` while that transaction waits for its block, after which the wallet publishes the listing by itself, or `publishing` when an existing lot of that exact amount was reused, in which case `commitTxid` is `null`.

```js
// 5,000 tokens for 2 PEARL the lot, off the book after three days
const listing = await window.anglr.list({
  tick: 'ponscat',
  amount: 5000,
  priceGrain: '200000000',
  expiresInHours: 72,
});
```

**Response**

```json
{
  "txid": "1ce4043d6985c023358c3c0dea7b202c47edea51a35ccbc438239def434a7f69",
  "commitTxid": "7b0e5a2c9d4f6e8a1c3b5d7f9e0a2c4b6d8f0e1a3c5b7d9f1e0a2c4b6d8f0e1a",
  "lotOutpoint": "1ce4043d6985c023358c3c0dea7b202c47edea51a35ccbc438239def434a7f69:0",
  "tick": "ponscat",
  "amount": "5000",
  "priceGrain": "200000000",
  "state": "confirming",
  "reusedLot": false
}
```

**Errors**

```js
'INSUFFICIENT_TOKENS'  // the account holds fewer tokens than amount
'NOT_TRADEABLE'        // the token is not traded on the launchpad
```

### `buy({ listingId })`

Take `listingId` from the launchpad's book, `GET https://api.anglr.fun/api/book`. The wallet fetches the seller's signed listing, checks the signature and that the lot really holds the tokens, builds the purchase and refuses to sign anything that would pay anyone but the seller.

```js
const { listings } = await fetch('https://api.anglr.fun/api/book?asset=ponscat&limit=1').then((r) => r.json());
if (listings.length) {
  const bought = await window.anglr.buy({ listingId: listings[0].listingId });
  console.log(`${bought.amount} ${bought.tick} for ${bought.spentGrain} grain`);
}
```

**Errors**

```js
'LOT_GONE'        // the tokens were sold or moved first
'TERMS_CHANGED'   // the listing changed after approval
'BAD_LISTING'     // the seller's signature does not verify; nothing was signed
'AUDIT_FAILED'    // the built purchase would have paid the wrong party; nothing was signed
```

### `cancelListing({ listingId })`

A listing is a signature over one output, so the only thing that truly ends it is moving that output. The wallet does both: it tells the launchpad, and it spends the lot back to the account. Only the account that listed can cancel; anyone else gets `NOT_YOURS`.

```js
const back = await window.anglr.cancelListing({ listingId: 412 });
```

### `makeOffer`, `cancelOffer`, `acceptOffer`

An offer is a message signed by the bidder: so many tokens, at such a price, until such a block. It moves no money. `expiresInHours` is required, 1 to 720. A holder who takes it calls `acceptOffer`, which lists exactly that amount at that price for that bidder alone; the bidder's wallet then buys it.

**Bidder**

```js
const { offerId, expiresAtHeight } = await window.anglr.makeOffer({
  tick: 'ponscat',
  amount: 5000,
  priceGrain: '150000000',
  expiresInHours: 24,
});
// later, to withdraw it
await window.anglr.cancelOffer({ offerId });
```

**Holder**

```js
const { offers } = await fetch('https://api.anglr.fun/api/offers?asset=ponscat').then((r) => r.json());
await window.anglr.acceptOffer({ offerId: offers[0].offerId });
```

The provider also carries `poolBuy`, `poolSell`, `poolPrepare` and `claimRewards`. Do not build on them. The first three come from an earlier design of pools, and the last is for holder rewards, which no longer accrue. Pools will hold [OP_CAT tokens](op-cat-tokens.md) and have calls of their own, documented here when they open.

## Events

`anglr#accountsChanged` fires on `window` as a `CustomEvent` whose `detail` is the array of addresses. It comes when the user connects the site, moves the site to another account, or unlocks the wallet. Only tabs open on the site's own origin hear it.

**events.js**

```js
// anglr#initialized is a plain Event, fired once as the provider arrives. It is
// often over before your script runs, so look for window.anglr first, as
// findAnglr() under "Detect the wallet" does.

// The site's account: on connect, on a move to another account, on unlock.
window.addEventListener('anglr#accountsChanged', (e) => {
  const [address] = e.detail;
  showAccount(address);
});
```

**Event**

```js
// What the listener receives:
e instanceof CustomEvent;   // true
e.type;                     // 'anglr#accountsChanged'
e.detail;                   // ['prl1pr5wm2rpvf2nacmetgumds52slgrew7cenpydr98pgkgsh09cmxjqkzv4jc']
```

There is no event for a lock or a disconnect, and no `on()` or `removeListener()`: these are plain DOM events, so use `addEventListener`. A page learns that it was locked out or disconnected from its next `getAccounts()`. A page cannot disconnect itself; the user does that in the wallet, under Connected sites.

### How your site is shown

The windows name the site by its `og:site_name`, else its `application-name`, else the first part of its title, beside its own icon from `<link rel="icon">`. The full origin is always shown under it. A connection is per origin: scheme, host and port.

## Errors

A call that fails rejects with an `Error` that has a string `code` and a readable `message`. There are no numeric codes. Handle the codes your page can do something about, and show `message` for the rest:

`errors.js`

```js
async function ask(action) {
  try {
    return await action();
  } catch (err) {
    switch (err.code) {
      case 'REJECTED': return null;                                       // they said no: fine
      case 'NOT_CONNECTED': await window.anglr.requestAccounts(); return ask(action);
      case 'BUSY': throw new Error('Finish the request already open in Anglr Wallet.');
      case 'TERMS_CHANGED': throw new Error('The price changed. Press the button again.');
      case 'UNAVAILABLE': throw new Error('Anglr Wallet could not be reached. Reload the page.');
      default: throw err;                                                 // err.message says why
    }
  }
}

const minted = await ask(() => window.anglr.mint({ tick: 'ponscat' }));
```

### Any call

| Code | Meaning |
| --- | --- |
| `REJECTED` | The user refused, or closed the window. Also a node that refused the transaction; `message` says which. |
| `NOT_CONNECTED` | The site is not connected, or was disconnected or moved to another account while the window was open. Nothing was sent. |
| `BUSY` | The site already has a request open in the wallet. |
| `BAD_REQUEST` | A parameter is missing, malformed or unknown. `message` names it. |
| `TIMEOUT` | The wallet did not answer: after 60 seconds for a read, five minutes for a call that opens a window. |
| `NOT_SUPPORTED`, `FORBIDDEN` | The call is not open to websites. |
| `BAD_ORIGIN` | Only https pages, and http on `localhost`, can connect. |
| `UNAVAILABLE` | The wallet could not be reached, usually because it was updated under an open tab. Reload the page. |

A locked wallet is not an error: the window opens on the lock screen, and the call carries on after the password.

### After the window opens

| Code | Meaning |
| --- | --- |
| `TERMS_CHANGED`, `TERMS_DIFFER` | The price or the listing changed after it was shown. Nothing was signed. |
| `INSUFFICIENT_SPENDABLE` | Not enough PEARL. Outputs that carry tokens or inscriptions are never spent as fuel. |
| `INSUFFICIENT_TOKENS` | The account holds fewer tokens than asked. |
| `SUPPLY_EXHAUSTED` | The token is fully minted, or not enough is left. |
| `NOT_TRADEABLE` | The token is not a launchpad token. |
| `TICKER_TAKEN`, `DEPLOY_IN_FLIGHT`, `WOULD_NOT_INDEX` | A deploy that would not count; nothing was sent. |
| `LOT_GONE`, `NOT_OPEN` | The listing or the offer is no longer there to take. |
| `NOT_YOURS` | The listing or offer was made by another account. |
| `BAD_LISTING`, `QUOTE_MISMATCH`, `AUDIT_FAILED`, `LOT_NOT_CREDITED` | The wallet's own checks of a purchase failed. Nothing was signed. |
| `UNREACHABLE`, `HTTP_503` and the like | The index or the launchpad did not answer the wallet. Try again. |

---

[All guides](README.md) · [Back to the front page](../README.md)
