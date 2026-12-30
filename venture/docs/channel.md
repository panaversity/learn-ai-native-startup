# Channel (step 41)

**Chosen to test: shop-to-shop referral** (founder, "14.b", 16 Dec 2026: "shop owners trust each other"). Draft by the co-founder; the reasons and the "not chosen" column are hers to correct.

## Why this one (evidence so far)

- All 5 pilot shops came through **one introducer**: the founding partner, who is known in the market (`docs/founders.md`). Trust between shopkeepers is how Ledger Desk got its first 5 shops.
- The pilot shops keep sending entries without being asked (15 and 16 Dec, `evidence/pilots/log.md`), and one shop paid Rs 500 on 16 Dec (`evidence/payments/payments.md`). A shop that uses and pays is the one most likely to tell a neighbour.
- **Against it:** no shop has referred another without being asked (metric "Referral", `docs/pmf-verdict.md`: not met). This channel is a bet, not a finding yet.

## Not chosen (for now)

| Channel | Why not first | What would change it |
| --- | --- | --- |
| Accountants who serve shops refer them | No accountant relationship yet (none found for the rule sign-off either) | An accountant who signs our rules and serves 5+ shops |
| WhatsApp groups of shopkeepers | Easy to reach, easy to be seen as spam; Meta's rules allow business messages only after opt-in | A group admin who invites us in |
| Wholesale suppliers (who already visit every shop) | Strong reach, but no contact yet | A supplier who asks for it |

## How the channel runs (built 16 Dec)

1. A paying or active shop owner tells a neighbour; the neighbour writes to Ledger Desk's WhatsApp number first. That first message is their **opt-in**; without it nobody is contacted.
2. The founder adds the neighbour to the tracker (`POST /admin/outreach {"action":"add",...}`, anonymised label, number kept only in Neon).
3. Follow-ups are drafted from two fixed templates (2 days, then 5 more days) and **sent only after the founder approves each batch**. A reply stops them; "stop" or "nahi" ends them for good.
4. The funnel counts come from the tracker (`{"action":"funnel"}`), never from memory.

Before anything is sent: Meta must approve the WhatsApp template (outside the 24-hour window free text is refused), and `WHATSAPP_OUTREACH_TEMPLATE` is set on production. Until then the Cron sends nothing.

## Deferred on 16 Dec 2026 (founder's decision)

The automated follow-ups wait. Ledger Desk's WhatsApp is still Meta's free **test number**, which can message only up to five recipients the founder adds herself, so it can't reach real neighbours. The founder does not want a second number now, and registering her personal number on the Cloud API would normally take it off the ordinary WhatsApp app (Meta's "coexistence" for WhatsApp Business app numbers may avoid that; availability in Pakistan not checked).

- The template may be submitted on the test account, to test the flow on her own number only.
- **18 Dec 2026 (founder-reported, "whatsapp pe template bhi approve hogaya hai"):** Meta approved the template. Still the test number, so it can reach only the up-to-five recipients she adds; real neighbours still can't be reached, and `WHATSAPP_OUTREACH_TEMPLATE` is not set on production yet. Evidence: [`evidence/channel/whatsapp-template-approved.png`](../evidence/channel/whatsapp-template-approved.png): `ledger_desk_follow_up_1`, Urdu, category **Marketing**, "Active - Quality pending", 0 sent. **Co-founder's note:** its text offers "ek hafte free", while experiment 02 offers the first month free; the two offers should match before it is used. **18 Dec 2026:** she first chose one month ("ek mahina free kardain"), then minutes later kept **one week** ("naya text 1 week ka hi rehne dete hain 1 month hata do"). The approved template stays as it is. The offer still differs from experiment 02 (first month free), so a shop that came through experiment 02 and later gets this follow-up sees two different offers.
- The three channel experiments run **by hand from the founder's own WhatsApp**, one line each below: date, channel, people reached, people interested, minutes spent. Counts only, no names or numbers.
- A real number and the automated follow-ups are decided after a channel shows it works.

| Date | Channel | Reached | Interested | Minutes | Note |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
