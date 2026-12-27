# Step 53 Revision Plan

Date: 25 Dec 2026
Status: Confirmed by founder

## Done when

I have completed case drills, examiner notes, and one gap-evidence action for my selected D4/D2/D5 objectives, and recorded what improved.

## Objectives (priority order)

| Priority | Objective | Why in plan | Drill(s) | "Done" for this objective |
|---:|---|---|---|---|
| 1 | 4.4 Durable Workers on Pi Durable and Durable Objects | Core D4 build skill; high-risk failure mode | Case drill + fault drill + examiner | I can explain replay/idempotency/hibernation and spot a fault from logs/tests |
| 2 | 4.5 Business Processes on Workflows, Queues and Cron Triggers | Core D4 workflow choice | Case drill + fault drill + examiner | I can choose Workflow vs Queue vs Cron and explain wait/outbox/idempotency |
| 3 | 4.6 The Three Governed Records | Core D4 architecture concept | Case drill + examiner | I can distinguish KSoR/SSoR/DSoR and unknown-outcome handling |
| 4 | 4.7 Multi-Tenant Data on Neon and Better Auth | Safety-critical D4 objective | Case drill + fault drill + examiner | I can explain tenant-from-sign-in, RLS, and cross-store isolation |
| 5 | 4.8 The Product as an MCP Connector | Product surface objective | Case drill + fault drill + examiner | I can explain stateless MCP, tool design, OAuth identity/role |
| 6 | 4.10 Long Work and Confirmations in the Chat | Safety + UX for irreversible actions | Case drill + fault drill + examiner | I can explain tasks, company-scoped events, sealed confirmation, re-check authority |
| 7 | 5.1 Security Review and Threats | Lowest domain practice area (D5 95.8%) | Case drill + examiner | I can identify prompt injection/threat model/least privilege/fail closed |
| 8 | 5.2 Compliance and Enterprise Readiness | D5 objective | Case drill + examiner | I can explain controls/evidence and avoid false certification claims |
| 9 | 5.3 Real People, Privacy and Honest Evidence | D5 objective | Case drill + examiner | I can explain consent/anonymization/synthetic data/no fabrication |
| 10 | 2.3 Problem Hypotheses and Markets | D2 validation foundation | Case drill + examiner | I can write/testable hypothesis + kill criteria + bottom-up sizing |
| 11 | 2.4 Customer Discovery and Prototypes | D2 evidence quality | Case drill + examiner | I can distinguish past-behavior evidence from leading/future questions |
| 12 | 2.5 Gate Decisions from Evidence | D2 decision quality | Case drill + examiner | I can separate signals from compliments and choose honest gate exit |

## Rules

- No mock exam questions.
- No AI answers to practice/exam questions.
- Diagnose/write before opening any sealed answer.
- Drill branches are throwaway (`drill/<objective>`) and never merged/deployed.
