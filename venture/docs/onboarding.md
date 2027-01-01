# A new shop's first month

**Version 1, 2026-12-23. Tried with a made-up shop on this computer, never with a real one.** The accountant should check the words about bookkeeping before a customer reads them.

It takes the owner about an hour, spread over a few days. That is a guess until the first pilot. Sit next to the first two, and say nothing while they try.

| # | Step | Who | Done when |
| --- | --- | --- | --- |
| 1 | Contract of success and pilot terms | founder, sponsor | both agreed, outside CloseBook |
| 2 | Permission to use the records | owner | their yes, as in `data-permission.md` |
| 2b | Add the owner's email to the secret `SHOP_OPENERS`: `npx cf workers secrets update SHOP_OPENERS --worker closebook-prod --type secret_text` replaces the whole list, so give all addresses with commas between. Keep the list in the password manager, never in this repo | founder | the owner can open a shop, and a stranger can't |
| 3 | Open the shop: sign in with an email, "Add a shop", choose the currency | owner | their home page shows its name |
| 3b | Write the names of staff and family under "Names to hide", before the first message | owner | the names are on the list |
| 4 | Invite the accountant, as **reviewer**. Never the same person as the owner | owner | the accountant is under "People" |
| 5 | Bring in the first month: "Records" | owner | "Sent to your accountant" |
| 6 | Check the records | accountant | the owner is told that they are in |
| 7 | Link WhatsApp, if they want to. Send any message, and enter the code it answers with | owner | the home page shows the number's end |
| 8 | Connect Claude or ChatGPT, if they use one | owner, accountant | "What still waits for me in CloseBook?" gets an answer |
| 9 | Record one expense with a photo | owner | "Recorded", or "waits for your accountant" |
| 10 | Start the close, and answer the questions | owner | no question waits |
| 11 | Check and sign the month | accountant | the owner is told that it is closed |
| 12 | Mark the shop as counted, by hand | founder | the weekly report counts it |

## Step 5: the files

Three files in CSV, with commas. "Records" shows an example of each.

| File | What | Where from |
| --- | --- | --- |
| Bank lines | Every line of one month: date, description, money in, money out | The bank's export |
| Accounts | Code, name, kind (income, expense or other), and whether viewers may see it | The old system, or the accountant writes it |
| Papers | Invoices and bills that aren't paid yet | The old system |

You also give the bank's balance at the start and at the end of the month.

**More than one bank account?** Bring in all of them together, up to four, each with its own lines, its balances and a short name. Never its number. If one is left out, its payments without a bill stay hidden, so CloseBook asks how many there are and refuses when one is missing.

**CloseBook refuses, and never guesses:** `03/04/2026` can be two days, so dates are written `2026-04-03`. If the lines don't lead from the first balance to the last, it says how much is missing. Nothing comes in until all of it is right.

**Banks' files differ.** For the first shops, the founder shows the owner how to change the columns, on the owner's own computer. Never ask for the file by email, and never paste it into an AI chat. Write down which bank and what had to change: that tells us what to build.

**What it can't take yet:** a fifth bank account, a second currency, or more than 500 lines in a month. Ask before the contract, not after.

## Step 8: an AI app

1. In Claude or ChatGPT, add a connector with the address on the home page.
2. Sign in, choose the shop, and allow it.
3. The accountant sees one more box: may this app sign for you? It is off at first. Leave it off in the first month.

What the app can do is what the person's role can do. A shop's owner never sees "sign".

## Questions they will ask

| Question | Answer |
| --- | --- |
| Does the AI do my books alone? | No. It prepares them. Your accountant checks and signs each month |
| What if it makes a mistake? | Before signing, the accountant sends the month back. A wrong expense can be taken back under "Records", and both entries stay visible |
| Does it pay my bills? | No. It can't move money |
| Is this tax advice? | No. Ask your accountant |
| Who sees my records? | You, your accountant, whom you invite, and we when you need help. See the privacy notice |
| Can I stop? | At any time. You get a copy, and we delete the rest, except what the law makes us keep |

## Feedback

"Tell us" on the home page takes four kinds: wrong, unclear, missing, good. Each keeps the role and the job's ID, and not who said it. Emails, numbers and links are taken out. A name can slip through.

- **Every Monday** the founder runs `npm run feedback` and `npm run report`, and writes `evidence/pilots/week-NN.md` from the template there. The AI reads it only after that.
- **Something urgent** goes to the founder directly. Answer within a working day.
- **Silence** for a week: ask them. It is seldom a good sign.
