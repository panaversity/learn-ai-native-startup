# Ledger Desk: how we look after your books

> For shop owners and their accountants. Drafted 16 Dec 2026; every line points to evidence in `framework-review.md`. Where we can't yet promise something, we say so.

**Your books are yours, and only yours.** Your shop is set by your sign-in, never by what is typed. The database itself refuses to show one shop's records to another, and we test that on every change.

**Nothing is written without your "haan".** Every entry is shown to you first ("sahi hai?"), and is written once.

**Who can see what.** The owner sees and approves everything. Staff can see balances and the night list. Every month, the owner gets a list of who has access, to confirm.

**Who looked, and when.** Every sign-in, change of access, approval and action by Ledger Desk staff is recorded, and only the owner can read that record.

**The AI.** Your messages are understood by an AI model run by Groq. Before anything reaches it, the names of your customers already in your books, phone numbers, emails and CNIC numbers are replaced with codes, and turned back afterwards. A customer's name the first time you mention them, or misspelled, can reach the AI as written. We don't call this anonymization.

**How long we keep things.** Your books: as long as you're with us; if you leave, you get a copy and the rest is deleted after one year. Your chat with the AI: deleted after 90 days without a message. Sent reminders and lists: 30 days. Access records and feedback: one year.

**Where.** The database is in Singapore (Neon, on AWS); the product runs on Cloudflare's network. Full list: `subprocessors.md`.

**Your data if Ledger Desk closes.** Your data is always yours. If we ever have to close the service, we will tell every shop 30 days before, give each shop its data as a CSV file, and then delete it.

**Taking your data out.** From the next release, the owner can download the books as a CSV file (every entry, its date and the balance), or ask us and we send it within 7 days.

**If something goes wrong.** If your data leaks, we tell you within 24 hours of finding out, with what happened and what we did.

**Backups.** The database can be put back to any moment in the last 6 hours. We tested this on 16 Dec 2026.

**Not yet:** two-step sign-in (coming later); a published security contact; a certificate such as ISO 27001 or SOC 2. Report a problem through the feedback in the product, or tell the founder directly.

*This page is not a certification or a legal opinion.*
