<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/hero-night.svg">
    <img src="assets/hero-day.svg" width="835" alt="Anglr Foundation: open infrastructure for Pearl">
  </picture>
</p>

<p align="center">
  <a href="https://anglr.foundation"><b>Website</b></a>&nbsp; ·&nbsp;
  <a href="https://explorer.anglr.foundation"><b>Explorer</b></a>&nbsp; ·&nbsp;
  <a href="docs/README.md"><b>Guides</b></a>&nbsp; ·&nbsp;
  <a href="https://anglr.foundation/roadmap"><b>Roadmap</b></a>&nbsp; ·&nbsp;
  <a href="https://x.com/anglrfoundation"><b>X</b></a>
</p>

Anglr Foundation builds the public infrastructure of the Pearl network: the wallet people keep their PEARL in, the explorer that shows what happens on the chain, the standards tokens and NFTs are written in, and the markets where they trade.

<p align="center">
  <a href="https://chromewebstore.google.com/detail/cehlcjbajcopbogcbcfkicnopegpakha"><img src="assets/wallet.webp" width="415" alt="Anglr Wallet, live. Create or import a wallet; your keys never leave your device."></a>
  <a href="https://explorer.anglr.foundation"><img src="assets/explorer.webp" width="415" alt="Pearl Explorer, live. Blocks, transactions and addresses as they happen."></a>
  <a href="docs/launchpad.md"><img src="assets/launch.webp" width="415" alt="Launchpad, being built. Launch a PRL-20 token in three steps and one signature."></a>
  <a href="docs/ordinals.md"><img src="assets/nft.webp" width="415" alt="NFT Marketplace, coming soon. Collections, mints and trading in one place."></a>
  <a href="docs/prl-20.md"><img src="assets/prl20.webp" width="415" alt="PRL-20, live. Deploy, mint and transfer, written into Pearl itself."></a>
  <a href="docs/op-cat-tokens.md"><img src="assets/swap.webp" width="415" alt="Swap, planned. Swap PEARL and OP_CAT tokens in one step, priced by liquidity pools."></a>
</p>

<br>

<p align="center">
  <a href="docs/README.md">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/build-night.svg">
      <img src="assets/build-day.svg" width="835" alt="Build on Pearl: no key, no account, no allow-list">
    </picture>
  </a>
</p>

### Read the chain

Blocks, transactions, addresses, tokens and NFTs, over plain HTTP. Any site may call it.

```js
const API = 'https://index.anglr.fun/api';
const token = await fetch(`${API}/tokens/prls`).then((r) => r.json());

console.log(`${token.minted} of ${token.maxSupply} minted`);   // 2100000000 of 2100000000 minted
```

### Connect a wallet

Anglr Wallet puts `window.anglr` on every page. Say what you want; the wallet builds the transaction, and the user approves it.

```js
const { accounts } = await window.anglr.requestAccounts();
const done = await window.anglr.mint({ tick: 'ponscat', count: 2 });

console.log(`${accounts[0]} minted ${done.amount} ${done.tick}`);
```

### Guides

| Guide | What it covers |
| --- | --- |
| [Quick start](docs/quick-start.md) | Connect a page to the wallet and mint a token |
| [Wallet API](docs/wallet-api.md) | Every call on `window.anglr`, its events and its errors |
| [Chain API](docs/chain-api.md) | Every address to call, with what it answers |
| [PRL-20](docs/prl-20.md) | The token standard, live on mainnet |
| [Launchpad](docs/launchpad.md) | What a launch writes to the chain, and how a trade settles |
| [Ordinals](docs/ordinals.md) | NFTs whose owner, price and royalty the chain itself enforces. Not open yet |
| [OP_CAT tokens](docs/op-cat-tokens.md) | Tokens with a pool nobody holds a key to. Not open yet |
| [Examples](examples) | Four small programs with no packages to install |

### Talk to us

Building something on Pearl, or found something wrong? [Open an issue](https://github.com/anglrfoundation/anglrfoundation/issues) or write to [contact@anglr.foundation](mailto:contact@anglr.foundation). A security problem goes to [support@anglr.foundation](mailto:support@anglr.foundation), not to an issue.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/bridge-night.svg">
    <img src="assets/bridge-day.svg" width="835" alt="">
  </picture>
</p>
