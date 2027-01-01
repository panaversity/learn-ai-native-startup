# Deploying

**Only to show it? `demo.md` costs nothing.** On 2026-12-25 the founder chose that for now, and left this page for later.

**Nothing has been deployed yet.** There is a Neon project, `closebook`, on the free plan in Singapore, made on 2026-12-28 with the founder's go-ahead. Its branches, `production` and `dev`, are empty. There is no Cloudflare project. The local parts were tried on 2026-12-23 against a local Postgres, with a stand-in for Cloudflare's command, and again on 2027-01-01 when we moved from `wrangler` to `cf`: setting up, going back, and a deploy as a dry run. The rest follows the makers' documentation.

The founder runs each command that touches an account. An AI prepares, explains and asks first.

| | Staging | Production |
| --- | --- | --- |
| Worker | `closebook-staging` | `closebook-prod` |
| Neon branch | `dev` | `production` |
| Queues | `closebook-staging-events`, and `-failed` | `closebook-prod-events`, and `-failed` |
| Bucket for files | `closebook-staging-receipts` | `closebook-prod-receipts` |
| Data | made up, always | real shops |

Both are in `cloudflare.config.ts`. No name is shared. **Use our own commands, `npm run deploy -- staging` or `-- production`.** A bare `npx cf deploy` would mean production, so the settings refuse it. In `cf`'s own commands, real shops are `--mode live`.

## Once: staging, about an hour

Everything here is on the founder's own computer and accounts. No key, password or connection string goes into a chat, an email or Git.

**What it costs,** checked on 2026-12-23 in the makers' pages. Look again before paying:

| What | Cost | Why it is needed |
| --- | --- | --- |
| Cloudflare Workers Paid | from $5 a month | [Email to anyone but your own verified addresses](https://developers.cloudflare.com/email-service/platform/pricing/) needs it. The free plan also gives each request only [10 ms of computing](https://developers.cloudflare.com/workers/platform/limits/) |
| A domain | a yearly fee | Sign-in codes come by email, and email needs a domain of our own |
| Neon | the free plan is enough for staging | |
| Anthropic | by use. Set a monthly limit | Reading receipts and messages |

| # | Step | Good when |
| --- | --- | --- |
| 1 | **Cloudflare:** make an account, turn on two-step sign-in, choose Workers Paid, and set a billing notification. Turn R2 on, which asks for a card | the notification is listed |
| 2 | **Domain:** buy one, in Cloudflare or elsewhere, and add it to the account | it says "Active" |
| 3 | **Email:** in the Email Service, set the domain up for sending. After signing in below, ask your AI for `cf`'s own command, with `cf cli search` | it says it is ready to send |
| 4 | **Neon:** make a project in the region the privacy notice names. Its first branch is `production`. Make a second one, `dev`, now, while there is no data. Turn Neon Auth off: we have our own | two branches |
| 5 | **Anthropic:** make a key only for staging, with a monthly limit. Then do "AI Gateway" in `docs/platform.md`: the key goes in there | the gateway lists the key |
| 6 | **Settings:** tell your AI the domain. It writes `BASE_URL`, `EMAIL_FROM` and the route below, and you commit them | `npm run check:deploy -- staging` says nothing stops it |
| 7 | **Your computer:** install Node 24, open the fork on the right branch, and open a terminal in `venture/product` | `node --version` says 24 |

```ts
// Step 6, in cloudflare.config.ts: the two addresses in PLACES, and beside workersDev
baseUrl: "https://staging.your-domain",
emailFrom: "closebook@your-domain",
domains: ["staging.your-domain"],
```

Then, in that terminal, one after another:

```bash
npm ci
```

```bash
npx cf auth login
```

```bash
npm run setup -- staging
```

The last one asks for two things, and doesn't show them: the owner's connection string of Neon's `dev` branch, with pooling off, and the Cloudflare token for AI Gateway. It runs the migrations, checks the walls, gives the Worker's two logins new passwords, makes the queues, the bucket and all other secrets, and hands them to Cloudflare. At the end it shows one secret for your password manager: it works the emergency stop.

If it stops halfway, run it again. It makes only what is missing.

**WhatsApp stays off** until its three secrets are set with `npx cf workers secrets update`, as in `cloudflare-cli-with-your-agent.md` in the academy's `docs/`. Staging doesn't need it to begin.


Then go on with "Every time", from row 1.

## Once: production

The same, later: Neon's `production` branch, a second Anthropic key, `npm run setup -- production`, and its own address under `live` in `cloudflare.config.ts`. Never make a branch of `production` once a real shop is in it: a branch copies the data.

## Every time

| # | Check | Command | Good when |
| --- | --- | --- | --- |
| 1 | What is committed is what is deployed | `git status` | nothing is listed |
| 2 | All tests, the walls between shops among them | `npm test` | only step 16's two expected failures |
| 3 | Settings | `npm run check:deploy -- staging` | nothing says STOP |
| 3a | What we promise customers | read the change with `venture/docs/security/` open | the security page, the list of companies and the questionnaire are still true. A new company, a new kind of data or a new way in means: change them first |
| 4 | Migrations | `npm run migrate`, then `-- --apply` | "Up to date", and the walls are whole |
| 5 | Deploy to staging, **after the founder's yes** | `npm run deploy -- staging`. It checks row 3 again first. The first time it also hands over the secrets that `npm run setup` made, and deletes their file | it prints the address |
| 6 | The walls, from outside, with two test addresses of your own | `npm run check:walls -- https://... a@... b@...` | "All held" |
| 6a | People's questions still reach the right tool | `npm run eval:connector`, `npm run gate:connector` | "Passed": 95%, and nothing wrong among those that may never fail. For an urgent repair the founder can give a reason, `OVERRIDE_REASON`, and it is kept with the score. Then the manual pass, if a screen or a tool changed: `client-matrix.md` |
| 7 | One made-up shop, from invitation to a signed month | `venture/docs/onboarding.md` | it closes |
| 8 | The same from 3 to 6 for production, **after a second yes** | with `-- production` | the same |
| 8a | Somebody would hear of trouble | open `/health` | `{"ok":true}`, after the first ten minutes |
| 9 | Read the logs for ten minutes | `npx cf observability tail --worker closebook-prod` | no line says `failed` |

Migrations run before the deploy, so each one must also work with the code that is still running. Adding is safe. Taking away needs two deploys.

## From GitHub, later

`.github/workflows/release.yml` does rows 2, 3 and 6a and then the deploy, each only if the one before passed. It is off. To turn it on, once production exists:

1. Three environments in the repository's settings. `staging` and `production-evals`: the variable `TARGET_URL`, and the secrets `ANTHROPIC_API_KEY`, `EVAL_OWNER_SESSION`, `EVAL_REVIEWER_SESSION`. `production`: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, **yourself as required reviewer**, and only the branch `main`.
2. The variable `CLOSEBOOK_LIVE` with the value `yes`.
3. Migrations, and the approved rules (`npm run rules`, `npm run knowledge`), stay with you: GitHub never gets the database's owner login.

On Mondays and Thursdays it also asks production's test shop, and GitHub emails you if it fails. Scheduled runs start only from the default branch.

## If it goes wrong

**Follow `runbook.md`.** In short:

1. Stop new work, for everyone: `npm run stop -- stop all`
2. Go back: `npm run rollback -- production`. **It doesn't take back a migration, or what Pi has written.** After a change of Pi's version, going back isn't possible: see `CLAUDE.md`.
3. If a shop's data may have been seen by someone else, the notice in `venture/docs/privacy-notice.md` starts to count.

## Who wakes whom

1. `ALERT_EMAIL` in `cloudflare.config.ts`: the address our alarms go to. **It is in the repo, so take one that names no person,** such as `alerts@your-domain`. `check:deploy` stops without it.
2. A watcher outside Cloudflare that asks `/health` every few minutes and phones when it isn't 200 twice. Without one, nobody hears when Cloudflare itself is down.
3. The status page: `venture/status/README.md`.

**A new key for links:** `npx cf workers secrets update LINK_SECRET --worker closebook-prod --type secret_text`, in your own terminal, with `new,old` at its prompt. After a week, again with `new` alone.

## The bill

After the first week, and then monthly, write down what Cloudflare, Neon and Anthropic each charged. Compare Anthropic's with the "Model cost" of `npm run report`. If they differ by more than a tenth, find out why before the next shop.

## Before the first real shop

`check:deploy` stops production until a person has reviewed the code. These it can't check:

- [ ] Each accepted risk in `security-review.md` has the founder's yes, A3 above all
- [ ] The red team has run on staging
- [ ] A lawyer has read the privacy notice and the pilot terms
- [ ] The load test has run on staging, a restore on Neon, and one drill with a second person: `load-report.md`, `restore-drill.md`, `incident-drill.md`
- [ ] The expert has approved the first rules. Without them every line becomes a question
- [ ] The accountant has signed the review contract
