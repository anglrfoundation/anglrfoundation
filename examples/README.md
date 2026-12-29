# Examples

No packages to install. The three programs need Node 18 or newer; run them from the root of this repository.

| Example | Run it | What it does |
| --- | --- | --- |
| [latest-blocks.mjs](latest-blocks.mjs) | `node examples/latest-blocks.mjs` | Prints the newest blocks |
| [token.mjs](token.mjs) | `node examples/token.mjs prls` | Prints a token's supply, its largest holders and its deploy as inscribed |
| [watch-address.mjs](watch-address.mjs) | `node examples/watch-address.mjs prl1p…` | Tells you when an address is paid |
| [connect.html](connect.html) | `npx serve examples`, then open `/connect` | Connects Anglr Wallet and shows what the address holds |

The wallet does not answer a page opened as a file, so serve `connect.html` as above.

[pearl.mjs](pearl.mjs) is the small client the programs share. It works in a page too.

The examples are under the [MIT License](LICENSE).

[Back to the front page](../README.md)
