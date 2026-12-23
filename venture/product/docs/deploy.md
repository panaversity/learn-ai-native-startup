# Deploying

**Nothing has been deployed yet.** There is no Cloudflare or Neon project behind this file. The local parts were tried on 2026-12-23, and the rest follows the makers' documentation.

The founder runs each command that touches an account. An AI prepares, explains and asks first.

| | Staging | Production |
| --- | --- | --- |
| Worker | `closebook-staging` | `closebook-prod` |
| Neon branch | `dev` | `production` |
| Queues | `closebook-staging-events`, and `-failed` | `closebook-prod-events`, and `-failed` |
| Bucket for files | `closebook-staging-receipts` | `closebook-prod-receipts` |
| Data | made up, always | real shops |

Both are in `wrangler.jsonc`. No name is shared. The second one adds `--env production` to every `wrangler` command below.

## Once, for each of the two

1. **Neon:** make the project in the region the privacy notice names. The first branch is `production`. Run the migrations there while it is empty, and only then make `dev` from it. Never make a branch of `production` after a real shop is in it: a branch copies the data.
2. **Migrations,** as the tables' owner, on the direct connection:

   ```bash
   OWNER_URL='...' npm run migrate
   ```

   It shows what would run. Then again with `-- --apply`. It ends by checking that every table is walled off, and that the Worker's logins have no special rights.
3. **The two logins:** give `app_worker` and `app_auth` a long password each, in Neon's SQL editor. Use different ones on the two branches.
4. **Cloudflare:** set a billing notification first. Then make the queues and the bucket:

   ```bash
   npx wrangler queues create closebook-staging-events
   ```

   ```bash
   npx wrangler queues create closebook-staging-events-failed
   ```

   ```bash
   npx wrangler r2 bucket create closebook-staging-receipts
   ```

5. **Address and mail:** put `BASE_URL`, `EMAIL_FROM` and the route in `wrangler.jsonc`. Set the domain up for sending in Cloudflare.
6. **Secrets,** one command each. It asks for the value, so it never lands in a file or in your shell's history:

   ```bash
   npx wrangler secret put DATABASE_URL
   ```

   The others: `AUTH_DATABASE_URL`, `ANTHROPIC_API_KEY`, `LINK_SECRET`, `EVENT_SECRET`, `AUTH_SECRET`, `OPS_SECRET`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_TOKEN`. Staging and production never share one. Make the four that end in `_SECRET`, apart from WhatsApp's, with `openssl rand -hex 32`. Never set `LAB`.

## Every time

| # | Check | Command | Good when |
| --- | --- | --- | --- |
| 1 | What is committed is what is deployed | `git status` | nothing is listed |
| 2 | All tests, the walls between shops among them | `npm test` | only step 16's two expected failures |
| 3 | Settings | `npm run check:deploy -- staging` | nothing says STOP |
| 4 | Migrations | `npm run migrate`, then `-- --apply` | "Up to date", and the walls are whole |
| 5 | Deploy to staging, **after the founder's yes** | `npx wrangler deploy` | it prints the address |
| 6 | The walls, from outside, with two test addresses of your own | `npm run check:walls -- https://... a@... b@...` | "All held" |
| 7 | One made-up shop, from invitation to a signed month | `venture/docs/onboarding.md` | it closes |
| 8 | The same from 3 to 6 for production, **after a second yes** | with `--env production` | the same |
| 9 | Read the logs for ten minutes | `npx wrangler tail --env production` | no line says `failed` |

Migrations run before the deploy, so each one must also work with the code that is still running. Adding is safe. Taking away needs two deploys.

## If it goes wrong

1. Stop new work, for everyone: `npm run stop -- stop all`
2. Go back: `npx wrangler rollback --env production`. **It doesn't take back a migration, or what Pi has written.** After a change of Pi's version, going back isn't possible: see `CLAUDE.md`.
3. If a shop's data may have been seen by someone else, the notice in `venture/docs/privacy-notice.md` starts to count.

## The bill

After the first week, and then monthly, write down what Cloudflare, Neon and Anthropic each charged. Compare Anthropic's with the "Model cost" of `npm run report`. If they differ by more than a tenth, find out why before the next shop.

## Before the first real shop

`check:deploy` stops production until a person has reviewed the code. These it can't check:

- [ ] Each accepted risk in `security-review.md` has the founder's yes, A3 above all
- [ ] The red team has run on staging
- [ ] A lawyer has read the privacy notice and the pilot terms
- [ ] The expert has approved the first rules. Without them every line becomes a question
- [ ] The accountant has signed the review contract
