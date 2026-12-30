# Receiving payments (step 37)

> Checked 16 Dec 2026. Ledger Desk's customers are small shops in Pakistan paying in PKR, so "from abroad" isn't needed yet; this records what exists and what to check with official sources before it is.

- **Stripe:** not offered to businesses registered in Pakistan (the founder's reason for decision 6). Check Stripe's own list of supported countries before relying on this.
- **JazzCash and Easypaisa** (her choice): both offer merchant accounts with online checkout. **Their integration guides and sandboxes are given to a registered merchant after sign-up**; we found no official public developer page, only third-party libraries, which we don't rely on. ⏳ The founder signs up for a merchant account; then the checkout page and a signed webhook replace the manual `/admin/payment` route.
- **Until then:** a shop pays by transfer to the founder's account, and the founder records it with `/admin/payment` (transaction id, never a phone number). No payment ever happens inside a chat or a connector screen.
- **If a customer abroad ever pays:** the founder checks with her bank and a tax adviser (State Bank of Pakistan rules on foreign remittances, and tax on export of services) before accepting it. Not answered from memory here.
