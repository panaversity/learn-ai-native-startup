# Step 40: Plugins and the Directories

**Done when (drafted with my AI, confirm it is yours):** the plugin packages my shared skill, three commands and the connector with a version and changelog, the four deliverables are separated in `distribution.md`, a listing package exists for each directory with its rules checked and dated, `customer-setup.md` is walked through with one customer or made-up company, and the paid check stays on the server.

## What was built (21 Dec 2026, with my AI)

- `venture/plugin/`: the manifest (`.claude-plugin/plugin.json`, version 0.1.0), the connector (`.mcp.json`), three commands (`/close-status`, `/open-questions`, `/review-close`), a usage skill (`skills/ledger-desk/SKILL.md`, no firm rules - those stay on the server), a `CHANGELOG.md` and a README on installing it locally.
- `venture/docs/distribution.md`: the four deliverables (plugin, Claude connector listing, ChatGPT app submission, direct URL install), each with what it ships, who it reaches, its own rules and what it does not include.
- `venture/docs/listing/claude/README.md` and `venture/docs/listing/chatgpt/README.md`: a draft listing text, the screenshots to take, the privacy pointers, the made-up test account and steps, and a rules checklist for the founder to fill and date.
- `venture/docs/customer-setup.md`: install, sign in, administrator approval, first job, update - with the walk-through table left for the founder.

## TO CONFIRM (mine)

- The connector URL in `.mcp.json` (staging today; production later).
- The rules checklists: read each directory's current guide and date it.
- The decision-log row for how the plugin bundles what.

## Not done yet

- The plugin tested in a real host (no host run).
- The paid-path test: step 37's paid check was wired on 22 Dec 2026 (see step 37 NOTES "Applied 22 Dec 2026"), so an unpaid-company test can now prove it; the test itself is still to add here.
- The directory submissions (the founder's, after review).
- The customer walk-through.


## Practice questions

Practice: 11 of 11 (1 A C, 2 D, 3 B, 4 C, 5 D, 6 A, 7 B, 8 A, 9 D, 10 C, 11 A)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would test the plugin in a real host before finishing the listing text, because no host run has happened. I would read each directory's current guide and date the rules checklist myself, since those rules change and the checklists are still mine to fill. I would also do the customer walk-through with one made-up company and record the paid-path test now that step 37's paid check is wired.

## Reflection

1. I learned how plugins can be packaged, listed in directories, installed through URLs, and configured for customers. I understood that a good plugin experience should make installation and setup easier.
2. The challenging part was understanding the complete journey from creating a plugin package to making it available to customers. I broke the process into packaging, listing, installation, and configuration.
3. I will explore plugin architecture, package manifests, installation workflows, and customer onboarding.
