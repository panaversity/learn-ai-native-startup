// The core interaction of the prop: a shop's month is open; the owner answers
// at most three questions about unclear transactions; then the month closes.
// No database, no model: the prop is a prop.

export type Txn = {
  id: string;
  date: string;
  description: string;
  amountPkr: number;
  category: string | null;
};

export type Question = {
  txnId: string;
  text: string;
  options: string[];
  answered: boolean;
};

export type CloseSummary = {
  total: number;
  categorized: number;
  answered: number;
  openItems: Array<{ txnId: string; reason: string }>;
  closed: boolean;
};

export const MAX_QUESTIONS = 3;

export class CloseSession {
  private readonly txns: Txn[];
  private readonly options: string[];
  private readonly asked: Question[];
  private readonly answers = new Map<string, string>();

  constructor(txns: Txn[], options: string[]) {
    this.txns = txns;
    this.options = options;
    this.asked = txns
      .filter((t) => t.category === null)
      .slice(0, MAX_QUESTIONS)
      .map((t) => ({
        txnId: t.id,
        text: `${t.date} - ${t.description} - PKR ${t.amountPkr}`,
        options,
        answered: false,
      }));
  }

  questions(): Question[] {
    return this.asked.map((q) => ({ ...q, answered: this.answers.has(q.txnId) }));
  }

  answer(txnId: string, choice: string): void {
    if (!this.asked.some((q) => q.txnId === txnId)) throw new Error(`${txnId} was not asked`);
    if (!this.options.includes(choice)) throw new Error(`${choice} is not an option`);
    this.answers.set(txnId, choice);
  }

  isClosed(): boolean {
    return this.asked.every((q) => this.answers.has(q.txnId));
  }

  summary(): CloseSummary {
    const openItems: Array<{ txnId: string; reason: string }> = [];
    let categorized = 0;
    let answered = 0;
    for (const t of this.txns) {
      if (t.category !== null) {
        categorized += 1;
        continue;
      }
      const answer = this.answers.get(t.id);
      if (answer === undefined) {
        openItems.push({ txnId: t.id, reason: "not asked yet" });
      } else if (answer === "ASK_BOOKKEEPER") {
        openItems.push({ txnId: t.id, reason: "owner asked the bookkeeper" });
      } else {
        categorized += 1;
        answered += 1;
      }
    }
    return { total: this.txns.length, categorized, answered, openItems, closed: this.isClosed() };
  }
}
