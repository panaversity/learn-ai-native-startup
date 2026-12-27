// Step 39: the skills service the MCP server and the worker call.
// Every answer is for one signed-in person of one company: shared skills plus
// that company's own, approved versions only, cached under a key that names both
// the company and the person. A draft is never served. The company's owner
// decides who may connect the connector at all.

import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { can } from "../core/roles.js";
import type { SkillStore } from "./store.js";
import {
  privateCacheKey,
  type ConnectionPolicy,
  type SkillDetail,
  type SkillSummary,
} from "./types.js";

export type SkillsDeps = {
  store: SkillStore;
  now: () => Date;
  /** Called on every approval and policy change; step 33's audit log plugs in here. */
  audit?: (entry: { action: string; companyId: string; userId: string; what: string; at: string }) => Promise<void>;
};

/** The app-facing answer, marked as caller-specific so no shared cache keeps it. */
export type PrivateAnswer<T> = T & { cache: "private" };

export class SkillsService {
  /** Key always starts with company and person; a generation clears a company's entries. */
  private readonly cache = new Map<string, SkillDetail | SkillSummary[]>();
  private readonly generation = new Map<string, number>();

  constructor(private readonly deps: SkillsDeps) {}

  private generationOf(companyId: string): number {
    return this.generation.get(companyId) ?? 0;
  }

  private clear(companyId: string): void {
    this.generation.set(companyId, this.generationOf(companyId) + 1);
  }

  /** The approved skills: shared, plus the company's own, newest version each. */
  async list(caller: Caller): Promise<PrivateAnswer<{ skills: SkillSummary[] }>> {
    if (!can(caller.role, "read_books")) throw new Refused("not-allowed", "Your role cannot read skills.");
    const key = `${privateCacheKey({ companyId: caller.companyId, userId: caller.userId, skillId: "list", version: this.generationOf(caller.companyId) })}`;
    const cached = this.cache.get(key);
    if (cached && Array.isArray(cached)) return { skills: cached as SkillSummary[], cache: "private" };

    const rows = await this.deps.store.all(caller.companyId);
    const latest = new Map<string, SkillSummary>();
    for (const row of rows) {
      if (row.status !== "approved") continue;
      const scope = row.companyId === null ? "shared" : "company";
      const id = `${scope}:${row.skillId}`;
      const existing = latest.get(id);
      if (!existing || row.version > existing.version) latest.set(id, { skillId: row.skillId, version: row.version, name: row.name, description: row.description, scope });
    }
    const skills = [...latest.values()].sort((a, b) => a.skillId.localeCompare(b.skillId));
    this.cache.set(key, skills);
    return { skills, cache: "private" };
  }

  /** One approved skill, its newest approved version; a draft is never served. */
  async get(caller: Caller, skillId: string, scope: "shared" | "company"): Promise<PrivateAnswer<{ skill: SkillDetail }>> {
    if (!can(caller.role, "read_books")) throw new Refused("not-allowed", "Your role cannot read skills.");
    const rows = (await this.deps.store.all(caller.companyId)).filter((row) => row.skillId === skillId && row.status === "approved" && (scope === "shared" ? row.companyId === null : row.companyId === caller.companyId));
    const row = rows.sort((a, b) => b.version - a.version)[0];
    if (!row) throw new Refused("not-found", "No approved skill by that name is available to you.");
    const key = privateCacheKey({ companyId: caller.companyId, userId: caller.userId, skillId: `${scope}:${skillId}`, version: row.version });
    const cached = this.cache.get(key);
    if (cached && !Array.isArray(cached)) return { skill: cached, cache: "private" };
    const skill: SkillDetail = {
      skillId: row.skillId,
      version: row.version,
      name: row.name,
      description: row.description,
      scope: row.companyId === null ? "shared" : "company",
      body: row.body,
      ...(row.source ? { source: row.source } : {}),
    };
    this.cache.set(key, skill);
    return { skill, cache: "private" };
  }

  /** The company's owner approves one of its versions; the approval is recorded. */
  async approveCompanySkill(caller: Caller, skillId: string, version: number): Promise<{ approved: true }> {
    if (caller.role !== "owner") throw new Refused("not-allowed", "Only the company's owner approves its skills.");
    const rows = await this.deps.store.all(caller.companyId);
    const row = rows.find((candidate) => candidate.companyId === caller.companyId && candidate.skillId === skillId && candidate.version === version);
    if (!row) throw new Refused("not-found", "No such draft for your company.");
    if (row.status === "approved") throw new Refused("already-approved", "That version is already approved.");
    const at = this.deps.now().toISOString();
    await this.deps.store.approveCompany(caller.companyId, skillId, version, caller.userId, at);
    await this.deps.audit?.({ action: "skill.approved", companyId: caller.companyId, userId: caller.userId, what: `${skillId}@${version}`, at });
    this.clear(caller.companyId);
    return { approved: true };
  }

  /** The owner sets who may connect; enforced at sign-in by canConnect. */
  async setConnectionPolicy(caller: Caller, policy: Omit<ConnectionPolicy, "companyId">): Promise<ConnectionPolicy> {
    if (caller.role !== "owner") throw new Refused("not-allowed", "Only the company's owner changes who may connect.");
    const saved = { companyId: caller.companyId, ...policy };
    await this.deps.store.saveConnection(saved);
    await this.deps.audit?.({ action: "skill.connection-changed", companyId: caller.companyId, userId: caller.userId, what: `${policy.allowedRoles.join(",")} ${policy.allowedUserIds.join(",")}`, at: this.deps.now().toISOString() });
    return saved;
  }

  /**
   * The sign-in check. No policy means the least access: only the owner, until
   * the owner decides. A named person on the list is allowed; otherwise the role
   * must be one the owner allowed.
   */
  async canConnect(caller: Caller): Promise<boolean> {
    const policy = await this.deps.store.connection(caller.companyId);
    if (!policy) return caller.role === "owner";
    if (policy.allowedUserIds.includes(caller.userId)) return true;
    return policy.allowedRoles.includes(caller.role);
  }
}
