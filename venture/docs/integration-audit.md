# What customers have built on us

**Nobody has built anything: there is no customer.** This page says what we would look for, and where the number comes from. Never fill it from made-up shops.

| What a shop could come to rely on | How we would see it | Today | What leaving would cost them |
| --- | --- | --- | --- |
| A closed month by a fixed day | closes finished, month after month | 0 shops | finding a bookkeeper again, and one messy month |
| The accountant signs with us, and has stopped building the month | minutes to sign (`product/docs/usage.md`) | 0 | the accountant's hours come back |
| Rules made from their own answers | `our-books`, and lessons in a release | 0 | explaining the shop again |
| The case file: why each line is where it is | questions about past months | 0 | nothing: they get an export |
| Their own software, told by our webhook | rows in `webhooks`, by shop | 0 | a developer's day |
| Their books, if they are native here | shops on `native-neon` | 0 | moving a year of books |

**The last row cuts both ways.** Books that are hard to take away keep a shop here, and scare it off at the start. We hand over everything with `npm run export:company`. So we may not count "hard to leave" as a strength.

## The one integration

**`close.ready_to_approve` to the accountant's own software.** An accountant with twenty shops sees one list of months to sign, in the program they use anyway. It is built, signed, documented and tested (`product/docs/platform.md`, `product/test/platform/keys.test.ts`), and each shop's software hears only of that shop. **No accountant asked for it.** The founder chooses the integration after five talks with people who would build on it.
