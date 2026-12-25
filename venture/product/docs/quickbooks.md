# Books that stay in QuickBooks Online

For a shop that already keeps its books there. Its accountant goes on working there, and our worker does the work in the same books. One setting, `companies.adapter`, says so. No tool knows the difference.

**It has never spoken to the real QuickBooks.** There is no developer account yet, and Intuit's pages can't be opened from where this was written. The adapter passes our contract tests against a stand-in that the AI wrote from what is known of their API (`test/quickbooks/stand-in.ts`). So our side is tested, and their side is assumed.

## What it does

| | |
| --- | --- |
| Reads | Accounts, open invoices, bills and credits, and all entries of a month: ours word for word, others from their journal report. Each time, live |
| Writes | One journal entry for each approved posting. It never changes or deletes one |
| Before it writes | Looks again: the accounts are active, the invoice is open, the month isn't closed there |
| Not twice | We claim the bank line, document and receipt in our database first. Then their `requestid`, and our own number on the entry |
| No answer | `OUTCOME_UNKNOWN`. We look for our number. If it isn't there, a person decides. Nothing is sent again |
| A plain no | Nothing was posted, and the claims are given back |
| Too fast | They allow 500 calls a minute for each company. On a 429 we wait as long as they say, three times at most |
| Can't read it | An error, and never half a month |

## What it can't do

Declared in `CONNECTOR`, in `src/dsor/quickbooks/ledger.ts`:

- **The bank's own lines.** They come from the feed or a file, and stay with us.
- **Making accounts, invoices or bills.** The contract test for bringing them in is skipped for this adapter. It is the only one.
- **Closing the month there.** The accountant sets the closing date.
- **Matching a payment to its invoice.** Our entry puts the money on the customer's account. The accountant matches it there.
- **One date for each line.** One posting is one journal entry. Each line's own day is in its text.

Two more: a shop's own skill (`our-books`) lists categories from our tables, so for these shops it lists none. And deleting a shop ends the connection here. The owner must also end it in QuickBooks.

## What we keep, and what we read there

- **Their records are the truth, and we keep no copy of them.** So nothing here goes stale, and there is no nightly job. The price: a question takes longer, and nothing is answered while QuickBooks is down.
- **We keep:** the bank's lines, receipts, approvals, the audit, case files, and which line, document or receipt was used once.
- Search looks through the shop's papers and our rules, which are with us in any case. It never searched entries.
- If answers get too slow, a copy may come: with the ID there, the time it was read, a limit after which it says "old", and their change notices. Not before.

## Whose books

- An owner signs in at QuickBooks and picks the company. What comes back must fit the request this owner began, in this shop.
- Tokens are encrypted and bound to the shop. A copied row can't be opened by another.
- One QuickBooks company belongs to one shop here. The database refuses a second.
- Row-level security doesn't reach into QuickBooks. So these tokens are the wall, and the cross-tenant test runs against this adapter too.

## Try it in their sandbox (the founder)

1. Make a developer account at developer.intuit.com, and an app. Take its **development** keys.
2. Put them in `.dev.vars`, and `"QUICKBOOKS": "sandbox"` in the settings on your computer. Never in the chat.
3. Allow the address `<BASE_URL>/quickbooks/back` in the app.
4. Connect a made-up shop on `/keys`. Then `npm run books -- --company <shop> --to quickbooks-online`.
5. Close a month. Compare with what QuickBooks shows. Look hardest at: the columns of the journal report, two customers in one entry, and an entry after their closing date.
6. Then a manual run of the contract tests against the sandbox: its first step is a stand-in that passes calls on. **Not built.**

## Before real shops

Intuit unblocks production keys after a questionnaire about the app. A listing in its store needs a technical review, about 20 days, and a security review, about a week, by its own pages. **Date to begin: open.** The questionnaire asks for a public address, terms and a privacy notice, so it waits for those.
