# From a report to a decision

Take the **first** question whose answer is yes. In doubt between two, take the higher. No customer's name or data goes into the report: write the job ID.

1. **Could somebody see another shop's data, or act in another shop?** → **S1**
2. **Was something posted, signed or charged without the right person's yes?** → **S1**
3. **Are books wrong, or was data lost?** → **S1**
4. **Can many shops not work, or can one not finish a month that is due now?** → **S2**
5. **Does a person get a wrong answer, or have to do our work by hand?** → **S3**
6. **Everything else,** also wishes → **S4**

| | First | Who | Answer the shop | Mended |
| --- | --- | --- | --- | --- |
| **S1** | `npm run stop -- stop all`, then chapter 5 of `product/docs/runbook.md` | founder, woken at any hour | within 1 hour | before new work is allowed again |
| **S2** | the runbook's chapter | founder | within 4 working hours | the same day, or a way around it |
| **S3** | write a failing test | AI, founder reviews | within 1 working day | this sprint or the next |
| **S4** | is it a wish? Then `scope.md`'s evidence rule | AI collects them | within 3 working days | only with a spec |

*The hours are proposals. A promise to customers is made in `service-levels.md` and the terms, and not here.*

## Always

- S1 stays S1 until a person has shown why it isn't. **A possible leak between shops is never lowered because "it was only once".**
- Every S1 to S3 gets a test that failed before the repair.
- After an S1: a written look back within two days, without blame.

## Three examples, all made up

| Report | Way | Result |
| --- | --- | --- |
| "I saw a supplier I don't know in my list" | Question 1: could it be another shop's? We can't rule it out | **S1** until we know |
| "It won't let me sign November, and tax is due tomorrow" | 4 | **S2** |
| "Can it show me a chart by weekday?" | 6 | **S4**, a wish |
