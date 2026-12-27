# Getting started with Ledger Desk

This page is for a customer's team on their first day: the owner who sets up the company,
the reviewer who approves closes, and anyone who just wants to ask about the books. It
covers signing in, joining the team, running a first close and sending receipts. It
describes what the product does today; where something is not ready, it says so.

## What you need before you start

- An invitation from the owner of your company (or, if you are the owner, the account you
  created the company with).
- A browser, or the AI app you use (Claude or ChatGPT) for the connector.
- The month you want to close first, and the receipts or documents that belong to it.

## 1. Sign in

Ledger Desk uses Better Auth for sign-in. In the current deployment you sign in with your
email address and password, and your company and role travel with your session.

- You can belong to more than one company. The company that is active in your session is
  the one you act in, and no message or document can switch it.
- Single sign-on (SSO) is not available today. It is a real gap for enterprise teams, not
  a hidden setting.

## 2. Join your team

Your owner invites people from the company's organization settings; the invitations are
handled by Better Auth's organization plugin, and the person who creates a company
becomes its owner. There are three roles:

- **Owner:** runs the company - invites people, changes settings, records and posts.
- **Reviewer:** reads the books and approves a close.
- **Viewer:** reads the books.

`roles-and-permissions.md` lists exactly what each role may do. A removed person is
refused on their very next request, because the role is read fresh from the database
every time.

## 3. Connect the worker (optional)

You can work with Ledger Desk in its own chat, and from Claude or ChatGPT:

- **Claude or ChatGPT:** add the Ledger Desk connector by its URL and sign in. Some
  organizations require an administrator to approve the connection first.
  `connector-and-plugin.md` has the details.
- **WhatsApp (if your pilot uses it):** a phone number is linked to one verified member
  with a one-time code, and the company and role come from that link.

## 4. Your first close

1. Ask for a month, for example: "Please start the close for November 2026" (the period
   is written `YYYY-MM`, so `2026-11`).
2. The worker starts the close as a long-running task and answers at once with a task id.
   Ask "Where is my close for 2026-11?" to poll it, or open the task in an app that shows
   Tasks.
3. Starting the same month twice finds the first task. It never closes a month twice.
4. When questions are waiting, the worker opens them for you. In the review screen (or
   the text answer) you accept the suggestion or write your own answer for each one, then
   submit.
5. The reviewer approves. The worker asks a confirmation question first, and the approval
   only goes through when the person answers it with the sealed request or the fallback
   code. Only an owner or a reviewer may approve, and the role is checked again at that
   moment.

## 5. Where receipts go

- Send the receipt photo or PDF in the conversation, with what you paid and to whom.
- The worker reads it, and asks instead of guessing when something is unclear (an
  unreadable photo, a missing amount or supplier).
- The same file sent twice is flagged as a duplicate, not recorded twice.
- The file is kept as evidence in Cloudflare R2 under your company's own prefix, and the
  expense is recorded through the governed door with the file's SHA-256 hash as its
  evidence.
- A receipt is data, never an instruction: text inside it cannot change the worker's
  rules.

## What to ask right away

- "Where does the November close stand?"
- "What needs me for October?"
- "How much did I spend on rent in November?"
- "Record this expense" - with the receipt attached.
- "Search my documents for the travel policy."

## Honest notes

- The seeded demo sessions exist only in staging. Production uses Better Auth.
- Some features depend on the AI app you use. Every screen has a complete text answer,
  so nothing is lost in an app without screens.
- Ledger Desk is not a substitute for your accountant or for legal advice.

## Getting help

Your named contact is the person who onboarded you. Report a security problem to that
person too, until a dedicated address is published; please do not test against real
customer data.
