# The free demo

It shows the whole product for nothing: no Cloudflare or Neon account, no domain, no card. For a hackathon, a video or a first look. **Made-up shops only.** A real shop needs `deploy.md`.

**Tried on 2026-12-25** on Linux, from sign-in to a closed month, through the connector too. The founder opened the public link the same day, and all pages were then gone through in a real browser. On 2026-12-30 the founder ran it on Windows, and connected Claude and ChatGPT. On 2027-01-01, after the move to `cf`, the founder ran it on Windows again and reports that the public link, signing in and the phone shop work. An AI app wasn't connected that time. Not tried yet: a Mac.

## Start it

You need [Node 24](https://nodejs.org) and this folder, `venture/product`, on your computer. Then, in a terminal there:

```bash
npm ci
```

```bash
npm run demo
```

The first time takes a few minutes. It brings its own database, and gets Cloudflare's small tunnel program. Then it prints a link that works anywhere, and one for an AI app.

- **The link lives as long as the terminal.** Each start makes a new one, so connect the AI app again then. The made-up shops stay. `npm run demo -- --fresh` forgets them.
- **A new link can take up to a quarter of an hour to work,** and says "site can't be reached" until then. Cloudflare publishes its address late: [a known fault](https://github.com/cloudflare/cloudflared/issues/1835), seen here on 2026-12-30. Leave the demo running, and wait for "The link works from outside now" in the terminal. A new start begins the wait again.
- **Emails show in the terminal** instead of being sent. So a judge who has the link can look at the sign-in page, and only you can sign in.
- **In a hurry,** `npm run demo -- --fresh --ready`. It does steps 1 to 6 below by itself: Olive's shop, Rae as reviewer, November's records brought in and checked, and the close started. Sign in as `olive@example.com`, and go on from step 7. It forgets the made-up shops of last time.
- **A shop in Pakistan, in rupees,** `npm run demo -- --fresh --ready --pk`. "Made-up Phone Shop": 20 bank lines, three missing bills and a cash withdrawal without a note, in `demo/mobile-shop/`. **The AI made up every line on 2027-01-01, and it stands for no real shop.** Its owner is Olive here too. Good for showing a shopkeeper, and for timing an accountant with a clock.
  - CloseBook asks its owner six questions, not only about the four unclear payments: also about the bank's fee (175) and the owner's drawings (15,000), because no paper stands behind them.
  - It shows no profit that means anything: phones and covers for 144,400 were bought, and nobody counted how many are left.
- **To pay with a test card at Stripe,** `npm run demo -- --fresh --ready --stripe`: `billing.md`.
- **For the incident drill,** `npm run demo -- --local --fresh --ready --drill`: `incident-drill.md`.
- **To search the shop's papers by meaning,** `npm run demo -- --fresh --ready --meaning`. It brings an embedder to your computer, about 590 MB the first time, and puts three made-up papers into Olive's shop: `evals/retrieval/harbour/`. The database here has no pgvector, so `scripts/demo.ts` puts a slow stand-in in its place. Without `--meaning`, papers are searched by words only.
- **To try signing in the chat,** which the product doesn't allow: `npm run demo -- --fresh --ready --try-signing`. It stops before the close, so that you can start it from an AI app, and Rae can tick a box that lets the app sign after it asks her.
- **Without the internet,** `npm run demo -- --local`.
- **If something goes wrong,** look in `.demo/log.txt`. It holds sign-in codes of the demo, so don't post it whole.

## The walk-through, about five minutes

Use two browser windows, one of them private, because there are two people.

| # | Who | Do | Say |
| --- | --- | --- | --- |
| 1 | Olive, the owner | Sign in as `olive@example.com` with the code in the terminal. Add a shop, in USD | "A shop opens its own account. No password." |
| 2 | Olive | On the home page, invite `rae@example.com` as reviewer | "She brings her own accountant." |
| 3 | Rae, the accountant | In the private window, open the invitation from the terminal and sign in | |
| 4 | Olive | "Records": month `2026-11`, start `2000.00`, end `5322.20`, and the three files from `demo/` | "Change one amount and it refuses all of it. It never guesses." |
| 5 | Rae | Open the link from the terminal, look, approve | "The AI can't let anything into the books by itself." |
| 6 | Olive | In Claude or ChatGPT: "Start the close of November 2026" | "She only talks." |
| 7 | Olive | "What still waits for me?", then answer the four questions. For one of the two payments, send any made-up picture as its bill | "It asks what only she can know." |
| 8 | Rae | Open the new link in the terminal, check, sign | "A person signs. That is the product." |
| 9 | Olive | Ask again: the month is closed | |

**Practise it twice before you show it,** and record a video as a spare: a free link can fail on the day.

## Connect Claude

In Claude's settings, under connectors, add a custom one with the link that ends in `/mcp`. Claude's free plan [allows one](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp). Sign in as Olive with the code from the terminal, choose the shop, and allow it. The AI app does the thinking, so this needs no Anthropic key.

## What the free way can't do

| | Why |
| --- | --- |
| Stay up when the computer sleeps | It runs on it |
| Hold a real shop | No backups, no real email, and a link that changes |
| Read a receipt photo or a chat message | That needs an Anthropic key with credit, in `.dev.vars` |
| Show answers that arrive bit by bit | Cloudflare's free link [doesn't pass them on](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). `scripts/demo.ts` turns most into one whole answer |
| Count for step 26 | It asks for production and two real shops |

## Why not Vercel?

CloseBook remembers each conversation in Durable Objects, runs the monthly close as a Cloudflare Workflow, and sends its events through Cloudflare Queues. Vercel has none of these three, so moving there means writing those parts again. It would also not solve the one thing that needs a domain, which is email.
