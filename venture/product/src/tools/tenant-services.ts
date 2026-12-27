// Wiring shared by the Worker shells: builds the tenant-scoped services the
// registry tools need (step 32 search, step 39 skills and their step 33 audit
// trail) from one Neon client. Kept out of deploy/ so it is type-checked and
// tested; the shell only supplies the client, the clock and the optional
// embedder/threshold.
//
// Search stays off unless both an embedder and the founder's threshold are
// configured: there is no guessed default threshold. When off, the tool
// registry reports "Search is not configured in this deployment."

import { randomUUID } from "node:crypto";
import { neonAuditStore, type AuditStore } from "../compliance/audit.js";
import type { Embedder } from "../search/embedder.js";
import { neonSearchStore, type SearchSqlClient } from "../search/neon-store.js";
import { SearchService } from "../search/service.js";
import { neonSkillStore, type SkillSqlClient } from "../skills/neon-store.js";
import { SkillsService, type SkillsDeps } from "../skills/service.js";

/** The Neon client shape the Worker shells already provide (tenant transaction + plain query). */
export type TenantSql = SkillSqlClient & SearchSqlClient;

/**
 * The SkillsService audit hook, stored in the step 33 compliance log. Skill
 * approvals and connection-policy changes are administrator actions on the
 * company; the log never holds a second copy of the door's records.
 */
export function skillsAuditHook(store: AuditStore, newId: () => string = () => randomUUID()): NonNullable<SkillsDeps["audit"]> {
  return async (entry) => {
    await store.append({
      id: newId(),
      companyId: entry.companyId,
      actor: entry.userId,
      action: "admin_action",
      targetType: entry.action,
      summary: entry.action === "skill.approved" ? `Approved skill ${entry.what}` : `Changed who may connect: ${entry.what}`,
      at: entry.at,
    });
  };
}

export type TenantServices = {
  audit: AuditStore;
  skills: SkillsService;
  search?: SearchService;
};

export type TenantServicesOptions = {
  sql: TenantSql;
  now: () => Date;
  /** bge-m3 through the Workers AI binding; absent on a deployment without the binding. */
  embedder?: Embedder;
  /** The founder's chosen similarity threshold (0 < t <= 1); absent keeps search off. */
  searchThreshold?: number;
  newId?: () => string;
};

export function tenantServices(options: TenantServicesOptions): TenantServices {
  const { sql, now } = options;
  const audit = neonAuditStore(sql);
  const skills = new SkillsService({
    store: neonSkillStore(sql),
    now,
    audit: skillsAuditHook(audit, options.newId),
  });

  let search: SearchService | undefined;
  if (options.searchThreshold !== undefined) {
    const threshold = options.searchThreshold;
    if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
      throw new Error("The search threshold must be a number above 0 and at most 1.");
    }
    if (!options.embedder) {
      throw new Error("A search threshold is configured but no embedder (the AI binding) is available.");
    }
    search = new SearchService({ store: neonSearchStore(sql), embedder: options.embedder, threshold });
  }

  return { audit, skills, ...(search ? { search } : {}) };
}
