# cost-model (step 13)

What one month of books for one kiryana shop costs Ledger Desk, before anything is built. `SPEC.md` first, tests written from it (seen failing), then `model.ts`.

```powershell
npm install
npm test        # 6 tests
npm run month   # the typical shop and the sensitivity table
```

Every input in `model.ts` is labelled measured, quoted or guessed. Change a guess in `TYPICAL_SHOP` when you measure it, and change its label to `measured`.
