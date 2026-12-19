# The three questions, for Ledger Desk (step 51): draft

> Drafted by the co-founder; opens Demo Day. Each answer links its evidence. The founder corrects the wording before she presents it.

## 1. What did we build? A Universal AI Application

One product, one core, two faces: the WhatsApp worker for shop owners, and an MCP connector and app inside Claude and ChatGPT. Against the five tests: [universal-ai-application.md](universal-ai-application.md).

## 2. How did we build it? Durable AI Workers, MCP Apps and the three records

- **Workers:** the Pi Durable shop worker, Workflows for long work, the Dream workflow, the daily count and monthly finance workers (`product/src/`).
- **MCP Apps:** the connector with OAuth sign-in, review screens and the dashboard (steps 21, 22, 38).
- **The three records:** KSoR knows (the shop's approved rules and skills; the partner approved `business-or-personal`, no accountant yet); SSoR tracks (one append-only case file per matter); DSoR acts (the door to the books, native Neon and QuickBooks adapters, one contract test suite).
- **Tests:** ⏳ the latest count from `npm test` on her machine (the co-founder's last run, 16 Dec: 422 passed, 18 skipped).

## 3. How did we enter the market? The Piggyback Protocol Pivot

- **Piggyback:** WhatsApp, which every owner already uses, and the AI apps' directories (listings prepared, not submitted).
- **Protocol:** one contract behind the door (the DSoR port), so QuickBooks is an adapter, not a rewrite.
- **Pivot:** not now. The channel's numbers: 5 shops through one introducer, 1 paying, no referral yet ([channel.md](channel.md)). Pivot thresholds are hers to set ([moat.md](moat.md)).
