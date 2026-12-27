// One coordinator object per worker: its budget, a lock per company and period,
// and a stop switch. The in-memory store stands in for the Durable Object.

export interface CoordinatorStore {
  budget(companyId: string): Promise<number>;
  setBudget(companyId: string, microUsd: number): Promise<void>;
  lock(companyId: string, period: string): Promise<boolean>;
  unlock(companyId: string, period: string): Promise<void>;
  stop(companyId: string): Promise<void>;
  isStopped(companyId: string): Promise<boolean>;
}

export function memoryCoordinatorStore(startingBudgetMicroUsd = 5_000_000): CoordinatorStore {
  const budgets = new Map<string, number>();
  const locks = new Set<string>();
  const stopped = new Set<string>();
  return {
    async budget(companyId) {
      return budgets.get(companyId) ?? startingBudgetMicroUsd;
    },
    async setBudget(companyId, microUsd) {
      budgets.set(companyId, microUsd);
    },
    async lock(companyId, period) {
      const key = `${companyId}:${period}`;
      if (locks.has(key)) return false;
      locks.add(key);
      return true;
    },
    async unlock(companyId, period) {
      locks.delete(`${companyId}:${period}`);
    },
    async stop(companyId) {
      stopped.add(companyId);
    },
    async isStopped(companyId) {
      return stopped.has(companyId);
    },
  };
}

export class Coordinator {
  constructor(
    private readonly store: CoordinatorStore,
    private readonly now: () => Date,
  ) {}

  async stop(companyId: string): Promise<void> {
    await this.store.stop(companyId);
  }

  async isStopped(companyId: string): Promise<boolean> {
    return this.store.isStopped(companyId);
  }

  /** One close per company and period at a time; a second starter gets nothing. */
  async withLock<T>(companyId: string, period: string, fn: () => Promise<T>): Promise<T | null> {
    if (!(await this.store.lock(companyId, period))) return null;
    try {
      return await fn();
    } finally {
      await this.store.unlock(companyId, period);
    }
  }

  /** Charges the budget; false means the budget is spent and new work must stop. */
  async charge(companyId: string, microUsd: number): Promise<boolean> {
    const left = await this.store.budget(companyId);
    if (left < microUsd) return false;
    await this.store.setBudget(companyId, left - microUsd);
    return true;
  }

  at(): string {
    return this.now().toISOString();
  }
}
