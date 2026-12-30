# Spec template (step 42)

No feature reaches Claude Code (or Codex) without these filled in. Short is fine; empty is not.

```
# <Feature name>

## The problem
One paragraph, in the shop's words where possible.

## The evidence (scope rule: 3 pilot shopkeepers asking unprompted, docs/scope.md)
- Shop __, date __, what they said or did (anonymised, from evidence/)
- Shop __, ...
- Shop __, ...
If fewer than 3: why build it anyway (a rail, a security fix, a gate requirement) or "not yet".

## Done when
One sentence a test can check.

## Failure cases (tests written first, seen failing)
1. ...
2. ...

## Tenant impact
Which tables it reads or writes; how the company comes from the sign-in; the cross-tenant test that covers it.

## Cost impact
Model calls per use x tokens; Cloudflare or Neon cost; whether it fits the free plans (docs/costs.md).

## Who decided
Me / the partner (shop work) / a rail / the co-founder's suggestion I accepted. One row in docs/decision-log.md.
```
