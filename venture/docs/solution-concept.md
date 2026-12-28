# Solution concept

**Version 1, 2026-12-22, by the AI co-founder.** It was written from guesses, before any interview, and doesn't yet follow version 5 of the problem: bills that go missing. Version 2 comes after five people have used the prop.

## The solution

CloseBook closes a small shop's month. Software matches what is certain, an AI Worker sorts the rest and suggests answers, and a qualified accountant checks the result. The owner gets only the few questions that nobody else can answer, on their phone, and then a finished month.

## The one interaction it depends on

**The owner answers three short questions on their phone, without help, and the month moves forward.**

If owners ignore the questions, guess, or call someone instead, the close stalls and nothing else matters. It is riskier than matching, which already works on made-up data.

The three questions are three different kinds of work:

1. Business or personal: a judgment only the owner can make
2. Which of two invoices was paid: a choice where a wrong guess does harm
3. A missing bill: work away from the phone, and our second riskiest assumption

Each one has a way to say "I don't know". If people can't use it, we would collect confident mistakes.

## What the prop leaves out on purpose

Sign-in, real data, a real camera, the accountant's side, reports, reminders, prices and any AI. The answers are thrown away.

## What would change this concept

- Someone picks an invoice at random rather than saying they don't know
- Most people leave the missing bill for later: then collecting documents comes first
- Someone hands the phone to another person: then that person is our user
