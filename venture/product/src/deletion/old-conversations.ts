// Why: which chats nobody has used for longer than the founder decided. Erasing one is erase(), as when somebody asks.
import type { Db } from "../db.ts";

export async function oldConversations(db: Db, companyId: string): Promise<string[]> {
  return db.tx(companyId, async (q) => (await q<{ id: string }>(
    `SELECT conversation_id AS id FROM assignments WHERE company_id = $1 AND conversation_id NOT LIKE 'process:%'
     GROUP BY 1 HAVING max(created_at) < now() - make_interval(days => (SELECT keep_days FROM retention WHERE data_class = 'conversations')) ORDER BY 1`, [companyId])).map((r) => r.id));
}
