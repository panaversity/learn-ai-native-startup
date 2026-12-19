# PCSF-F scorer (step 52)

Built by the co-founder with the founder's format choice (18 Dec 2026); tests were written first and seen failing.

```text
cd step-52-know-the-exam\exam\scorer
npm install
npm test
npm run score                     # my-answers.md -> readiness.md
npm run draw -- 1                 # a 35-question diagnostic, seed 1 (close every AI app before opening it)
npm run score-diagnostic -- 1     # scores diagnostic-1-answers.md by domain
```

It reads keys from the `### Answers` section of every step-01 to step-51 README and never opens the step-54 mock folders. Checked by hand: step 7's eleven keys match its README; the total (406 of 540) and every domain match `venture/docs/practice-scores.md`.
