# What the privacy filter finds, and what it misses

**Measured on 2026-12-25 on a computer with 4 cores, no graphics card.** `openai/privacy-filter`, commit `7ffa9a0`, 4-bit weights, through Transformers.js 4.3.2. The texts are 119 made-up ones by the AI: messages, bank lines, receipts and invoices, in several languages and scripts, because no country is chosen yet. **They aren't real customers' texts**, and the rules were improved once after looking at the result, so real texts will do worse.

Found means that every letter was marked. A half-hidden name isn't hidden.

| How | private_person recall | private_address recall | private_email recall | private_phone recall | account_number recall | secret recall | All recall | Precision | Clean texts marked |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| rules | 0% | 0% | 100% | 82% | 100% | 0% | 26% | 96% | 1 of 38 |
| model 0.05 | 77% | 100% | 100% | 91% | 91% | 100% | 84% | 74% | 14 of 38 |
| both 0.05 | 77% | 100% | 100% | 100% | 100% | 100% | 86% | 76% | 14 of 38 |
| model 0.3 | 74% | 71% | 100% | 91% | 64% | 50% | 76% | 76% | 11 of 38 |
| both 0.3 | 76% | 71% | 100% | 100% | 100% | 50% | 82% | 80% | 12 of 38 |
| model 0.5 | 74% | 57% | 100% | 91% | 64% | 50% | 74% | 79% | 9 of 38 |
| both 0.5 | 74% | 57% | 100% | 100% | 100% | 50% | 80% | 81% | 10 of 38 |
| model 0.9 | 73% | 43% | 100% | 91% | 55% | 50% | 71% | 85% | 6 of 38 |
| both 0.9 | 73% | 43% | 100% | 100% | 100% | 50% | 78% | 86% | 7 of 38 |

**In plain words:** at 0.05, where it is set now, it hides 86 of 100 personal parts and 77 of 100 names. At 0.5 it hides 80 of 100 personal parts, and 74 of 100 names. One in four names reaches the model. So this is a layer that makes less personal data travel. It doesn't make anything anonymous.

## The pattern in the misses

- **Names in capital letters in bank lines:** half of them. That is our most common text.
- **Names in Arabic, Hindi, Thai, Cyrillic and Japanese letters.** The model's page says so too.
- **Initials**, and addresses that aren't English.
- **Shops named after people** are hidden though they needn't be, such as John Lewis. The model then books "[PERSON_1]", and code puts the name back.
- Fixed formats are found by the rules every time in this set. The model alone finds 64% of account numbers.

Missed, both 0.5:
- address: Calle Inventada 45, piso 2
- address: Rua Imaginária 120, 3º andar
- initials: A. R. Osei
- initials: R. ALVAREZ
- language: Nguyễn Thị Hoa
- phone: NANA OWUSU
- plain: 8 Mill Road, Easton
- plain: D MOYO
- plain: IMRAN SIDDIQUI
- plain: Kwame Boateng
- plain: Olive Grant
- plain: Rico Alvarez
- plain: Tom B.
- script: ИВАНОВА М
- script: احمد رضا
- script: خالد منصور
- script: प्रिया शर्मा
- script: สมชาย ใจดี
- script: タナカ ハナコ
- secret: Shop-2026-Winter!

Marked, and not personal, both 0.5:
- account: INV 2041 (account_number)
- address: , rent (private_address)
- address: boxes (private_address)
- business name: 0021 (private_phone)
- business name: Dr. Martens boots (private_person)
- business name: JACK (private_person)
- business name: JONES (account_number)
- business name: John Lewis (private_person)
- business name: Laura Ashby (private_person)
- business name: Paul. Baguette (private_person)
- business name: WILLIAM MORRIS (private_person)
- initials: CHQ (account_number)
- language: Regale (private_address)
- none: 0099812 (account_number)
- none: 88120934 3 (account_number)
- none: BATCH (private_person)
- none: BRANCH 114 (account_number)
- plain: SEPA (account_number)
- plain: TAXI (private_person)
- plain: sum (private_address)

## The choice for each flow: the founder's

| Flow | Threshold now | Who set it | Finds / marks wrongly |
| --- | --- | --- | --- |
| `converse` | 0.05, and the shop's list of names | the founder, 2026-12-31 | 86% / 14 of 38 clean texts touched, before the list |
| `feedback`, `learn` | 0.05 | the founder, 2026-12-31 | 86% / 14 of 38 |
| `search` | 0.05 | the founder, 2026-12-31 | 86% / 14 of 38 |

Going down to 0.05 finds 86% of all parts, and 77% of names instead of 74%. It touches 14 of 38 clean texts. In `converse` code puts a wrong mark back. **In every flow the founder finds a missed name the dearer mistake:** a person's name at the provider is a leak, and a shop's name hidden by mistake is a nuisance.

**The list of names** (`/names`, `src/privacy/names.ts`): an owner writes down the people who come up in their books, and code hides each of them wherever it stands as a whole word, in capitals or not. It finds every name that is on it and spelled that way. How many names in a real shop's books are on its list, nobody has measured.

## What it costs to run

| | Measured here | In the cloud |
| --- | --- | --- |
| Memory | 2.5 GB after the start, 3.1 GB after 800 texts | `standard-1` has 4 GB. Tight: measure it |
| Start | 13 seconds | not measured |
| One short text | about 0.5 seconds on 4 cores | `standard-1` has half a core, so perhaps ten times slower. **A guess** |
| 4,000 letters | 1.6 seconds | not measured |
| 1,000 messages | | about $0.30, **a calculation from guesses**: three texts for a message, 5 seconds each, at $0.0000025 for a GiB-second and $0.00002 for a vCPU-second. Time in which it is awake and waiting costs memory too, and would be most of the bill |

Prices: [Cloudflare Containers](https://developers.cloudflare.com/containers/platform/pricing/), read through a web search on 2026-12-25. It needs the Workers Paid plan.

## Not measured

- **The worker's own accuracy with and without masking.** That needs an Anthropic key and the golden set.
- Anything on Cloudflare.

## Run it again

```bash
cd venture/product/privacy-filter && npm ci && npm run weights
```

It downloads 900 MB. Then `npm start` in that folder, and in `venture/product`:

```bash
PRIVACY_FILTER_URL=http://localhost:8790 npm run eval:privacy
```
