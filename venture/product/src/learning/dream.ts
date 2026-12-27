// Step 43: dreaming - the second loop.
// A dream reads ONE company's recent experience and asks an injected model for
// candidate lessons. It writes ONLY candidates: never approved memory, never a
// KSoR rule. Every candidate carries its evidence, and a proposal that cites an
// experience the dream did not read is refused, so a model cannot invent where
// a lesson came from.
//
// The model is an interface with a fake in the tests: no key, no network. The
// rules (window, least evidence, most candidates) are the founder's, from
// learning-rules.md; this file sets none of them.

import { z } from "zod";
import type { CandidateStore, ExperienceStore } from "./store.js";
import { memoryRecordSchema, type ExperienceRecord, type MemoryRecord } from "./types.js";

/** What the model may propose: a lesson, its evidence, and why it believes it. */
export const dreamProposalSchema = z
  .object({
    lesson: z.string().min(5).max(2000),
    evidenceExperienceIds: z.array(z.string().min(1)).min(1),
    rationale: z.string().min(1).max(1000),
  })
  .strict();
export type DreamProposal = z.infer<typeof dreamProposalSchema>;

export type DreamInput = {
  companyId: string;
  /** Only this company's experience, already filtered by the store. */
  experiences: ExperienceRecord[];
  maxCandidates: number;
};

/**
 * What a dream needs from a model. The id is the lesson's author, and the gate
 * must use a different model. The answer is untrusted input and is parsed.
 */
export interface DreamModel {
  readonly id: string;
  propose(input: DreamInput): Promise<unknown>;
}

/**
 * TO CONFIRM (founder): every number here is set in learning-rules.md, not by
 * this code. They have no defaults on purpose.
 */
export const dreamRulesSchema = z
  .object({
    /** How many past assignments one dream reads. */
    experienceWindow: z.number().int().min(1),
    /** The least independent assignments a lesson may rest on. */
    minEvidenceAssignments: z.number().int().min(1),
    /** The most candidates one dream may write. */
    maxCandidates: z.number().int().min(1),
  })
  .strict();
export type DreamRules = z.infer<typeof dreamRulesSchema>;

export type DreamDeps = {
  model: DreamModel;
  experiences: ExperienceStore;
  candidates: CandidateStore;
  rules: DreamRules;
  /** Injected in tests; random in production, as the product's ids are. */
  newId?: () => string;
  now?: () => string;
};

export type DreamRejected = { lesson: string; reason: string };
export type DreamResult = { candidates: MemoryRecord[]; rejected: DreamRejected[] };

export class Dream {
  private readonly settings: DreamRules;

  constructor(private readonly deps: DreamDeps) {
    this.settings = Object.freeze(dreamRulesSchema.parse(deps.rules));
  }

  get rules(): DreamRules {
    return this.settings;
  }

  async run(companyId: string): Promise<DreamResult> {
    // The company comes from the caller, and the store filters by it first.
    const experiences = await this.deps.experiences.recent(companyId, this.rules.experienceWindow);
    if (experiences.some((row) => row.companyId !== companyId)) {
      throw new Error("the experience store returned another company's row");
    }
    if (experiences.length === 0) return { candidates: [], rejected: [] };

    const known = new Map(experiences.map((row) => [row.id, row]));
    const raw = await this.deps.model.propose({
      companyId,
      experiences: experiences.map((row) => ({ ...row })),
      maxCandidates: this.rules.maxCandidates,
    });
    if (!Array.isArray(raw)) throw new Error("the dream model must answer with a list of proposals");

    // Parse every proposal before writing anything: a bad answer writes nothing.
    const proposals = raw.map((entry, index) => {
      const parsed = dreamProposalSchema.safeParse(entry);
      if (!parsed.success) throw new Error(`proposal ${index + 1} is not a candidate lesson: ${parsed.error.message}`);
      return parsed.data;
    });

    const existing = await this.deps.candidates.forCompany(companyId);
    const seen = new Set(existing.map((row) => row.lesson.trim().toLowerCase()));
    const accepted: DreamProposal[] = [];
    const rejected: DreamRejected[] = [];

    for (const proposal of proposals) {
      const evidence = [...new Set(proposal.evidenceExperienceIds)];
      const foreign = evidence.filter((id) => !known.has(id));
      if (foreign.length > 0) {
        // No invented evidence: the whole dream is refused, nothing is written.
        throw new Error(`a proposal cites experience this dream did not read: ${foreign.join(", ")}`);
      }
      if (evidence.length < this.rules.minEvidenceAssignments) {
        rejected.push({
          lesson: proposal.lesson,
          reason: `rests on ${evidence.length} assignment(s); learning-rules.md asks for at least ${this.rules.minEvidenceAssignments}`,
        });
        continue;
      }
      const key = proposal.lesson.trim().toLowerCase();
      if (seen.has(key)) {
        rejected.push({ lesson: proposal.lesson, reason: "a candidate with this lesson exists" });
        continue;
      }
      if (accepted.length >= this.rules.maxCandidates) {
        rejected.push({ lesson: proposal.lesson, reason: `over this dream's limit of ${this.rules.maxCandidates}` });
        continue;
      }
      seen.add(key);
      accepted.push({ ...proposal, evidenceExperienceIds: evidence });
    }

    const createdAt = (this.deps.now ?? (() => new Date().toISOString()))();
    const newId = this.deps.newId ?? (() => crypto.randomUUID());
    const candidates = accepted.map((proposal) =>
      memoryRecordSchema.parse({
        id: newId(),
        // The company is the run's, never the model's answer.
        companyId,
        scope: "company",
        status: "candidate",
        lesson: proposal.lesson,
        evidence: proposal.evidenceExperienceIds.map((id) => ({ kind: "experience", id })),
        authorModelId: this.deps.model.id,
        version: 1,
        createdAt,
      }),
    );
    for (const candidate of candidates) await this.deps.candidates.save(candidate);
    return { candidates, rejected };
  }
}
