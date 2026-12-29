# OP_CAT tokens

An OP_CAT token comes with its own market. The transaction that creates it also makes a pool: a single taproot coin that holds the token's PEARL and is spent by script alone. There is no key to it, for its creator or for anyone else.

|  | Goes into the pool | Comes out |
| --- | --- | --- |
| Buy | PEARL | New tokens |
| Sell | Tokens | PEARL |

## What OP_CAT does

An ordinary script asks who is spending a coin. An OP_CAT script also asks where the coin is going. The spender supplies the parts of the transaction, and the script joins them with `OP_CAT`, hashes them and checks the result against the transaction itself. It can then insist on what the outputs are: the pool must come back as the same pool, with the right amount in it. A spend that breaks a rule is invalid, and no node accepts it.

## How it works

- **Price.** A constant-product curve, checked by the pool's script on every trade: `(x + V) × y ≥ V × S`. `x` is the PEARL paid in, `y` the tokens unsold, `S` the supply and `V` a fixed amount that sets the opening price.
- **Supply.** One billion, all of it unsold at the start. A buy makes tokens and a sale returns them to the pool, so there can never be more than `S`.
- **Token coins.** A balance is held in coins. The transaction that makes one commits to its owner and amount by hash, and spending it means showing the two transactions behind it. A coin with no real history cannot move.
- **Orders.** A trader signs once, with the least they will accept. Anyone can fill the order, never for less, and the trader can take it back until then.

## One trade, one transaction

| Part | What it is |
| --- | --- |
| Input 0 | The pool coin |
| Inputs 1 to 4 | Up to four orders, buys and sells together |
| Output 0 | The pool coin again, under the same script |
| Output 1 | The state: a hash of the tokens unsold and of who receives what |
| Outputs 2 to 5 | One for each order: tokens to a buyer, PEARL to a seller |

It all happens or none of it does: nobody can be left having paid without being given their side.

The full specification will be published here when the standard opens.

---

[All guides](README.md) · [Back to the front page](../README.md)
