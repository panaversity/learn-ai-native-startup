# Ledger Desk prop (step 14)

**A prop for a conversation, not a product.** One page that looks like a chat: the owner sends a parchi photo or a line of text, and Ledger Desk replies with what it understood and asks "Sahi hai?". Nothing is real: there is no AI (every reply is scripted), no sign-in, no database, no network, and **all data is synthetic** (made-up suppliers "Sample Flour Mills (farzi)", "Demo Kiryana A").

## Run it

Open `index.html` in a phone's browser or on a laptop (double-click it; it needs nothing else). To put it on a phone without a server: copy the `prototype` folder to the phone, or open it on the laptop with the browser's phone view (F12, then the phone icon).

## What to try in a session

- 📎 → pick a parchi: printed flour bill (on credit), milk slip (cash), a **messy handwritten** daal parchi (the prop says it couldn't read it well).
- Type: `bijli ka bill 7340 diya` (an expense), `ghar ke liye rashan 3000` (asks "dukaan ya ghar?"), `udhaar 1200` (credit sale).
- The button at the top right switches **"Har entry par jawab"** (a reply to confirm each entry) to **"Din ki ek list"** (one list to confirm at the end of the day); tap it again to send the day's list. This tests the step 13 cost decision.
- On a laptop, press `s` to print the session's taps to the browser console for your notes.

## What it leaves out on purpose

Real reading of photos (scripted), WhatsApp itself, accounts, totals, profit, the month-end close, udhaar balances, corrections that actually change anything, Urdu script, voice notes. See `venture/docs/solution-concept.md`.
