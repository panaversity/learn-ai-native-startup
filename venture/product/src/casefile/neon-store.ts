// The case file in Neon: every call runs inside the tenant transaction, so the
// forced row-level security policy scopes it to one company. appendOnce is one
// insert with ON CONFLICT DO NOTHING; on conflict it reads the existing record.

import type { SqlClient } from "../dsor/adapters/native-neon.js";
import type { CaseFileStore, CaseRecordRow, MatterRow } from "./store.js";

type Row = Record<string, unknown>;

const COLUMNS = "id, matter_id, company_id, kind, text, origin, occurred_at, recorded_at, superseded_by, ksor_versions, read_ids";
const PARAMS = "$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11";

function matterOf(row: Row): MatterRow {
  return { id: String(row.id), companyId: String(row.company_id), period: String(row.period), openedAt: String(row.opened_at) };
}

function recordOf(row: Row): CaseRecordRow {
  return {
    id: String(row.id),
    matterId: String(row.matter_id),
    companyId: String(row.company_id),
    kind: row.kind as CaseRecordRow["kind"],
    text: String(row.text),
    origin: row.origin as CaseRecordRow["origin"],
    occurredAt: String(row.occurred_at),
    recordedAt: String(row.recorded_at),
    supersededBy: row.superseded_by === null || row.superseded_by === undefined ? null : String(row.superseded_by),
    ksorVersions: (row.ksor_versions ?? []) as string[],
    read: (row.read_ids ?? []) as string[],
  };
}

function recordParams(row: CaseRecordRow): unknown[] {
  return [
    row.id,
    row.matterId,
    row.companyId,
    row.kind,
    row.text,
    row.origin,
    row.occurredAt,
    row.recordedAt,
    row.supersededBy,
    row.ksorVersions,
    row.read,
  ];
}

export function neonCaseFileStore(client: SqlClient): CaseFileStore {
  return {
    async createMatter(row) {
      await client.transaction(row.companyId, async (query) => {
        await query.query(
          "insert into case_matters (id, company_id, period, opened_at) values ($1, $2, $3, $4) on conflict (company_id, id) do nothing",
          [row.id, row.companyId, row.period, row.openedAt],
        );
      });
    },

    async getMatter(companyId, id) {
      return client.transaction(companyId, async (query) => {
        const { rows } = await query.query("select id, company_id, period, opened_at from case_matters where company_id = $1 and id = $2", [companyId, id]);
        return rows[0] ? matterOf(rows[0]) : null;
      });
    },

    async listMatters(companyId) {
      return client.transaction(companyId, async (query) => {
        const { rows } = await query.query("select id, company_id, period, opened_at from case_matters where company_id = $1 order by id", [companyId]);
        return rows.map(matterOf);
      });
    },

    async append(row) {
      await client.transaction(row.companyId, async (query) => {
        await query.query(`insert into case_records (${COLUMNS}) values (${PARAMS})`, recordParams(row));
      });
    },

    async appendOnce(row, idempotencyKey) {
      return client.transaction(row.companyId, async (query) => {
        const inserted = await query.query(
          `insert into case_records (${COLUMNS}, idempotency_key) values (${PARAMS}, $12)
           on conflict (company_id, idempotency_key) where idempotency_key is not null do nothing
           returning ${COLUMNS}`,
          [...recordParams(row), idempotencyKey],
        );
        if (inserted.rows[0]) return recordOf(inserted.rows[0]);
        // The key exists already: read it back within the same tenant.
        const existing = await query.query(`select ${COLUMNS} from case_records where company_id = $1 and idempotency_key = $2`, [
          row.companyId,
          idempotencyKey,
        ]);
        if (!existing.rows[0]) throw new Error("The key conflicted but no record was found in this company.");
        return recordOf(existing.rows[0]);
      });
    },

    async supersede(companyId, matterId, id, byId) {
      await client.transaction(companyId, async (query) => {
        await query.query(
          "update case_records set superseded_by = $4 where company_id = $1 and matter_id = $2 and id = $3 and superseded_by is null",
          [companyId, matterId, id, byId],
        );
      });
    },

    async eraseContent(companyId, matterId, id, marker) {
      // Deletion, not editing: only the personal content column changes; the shape stays.
      await client.transaction(companyId, async (query) => {
        await query.query("update case_records set text = $4 where company_id = $1 and matter_id = $2 and id = $3", [companyId, matterId, id, marker]);
      });
    },

    async list(companyId, matterId) {
      return client.transaction(companyId, async (query) => {
        const { rows } = await query.query(`select ${COLUMNS} from case_records where company_id = $1 and matter_id = $2 order by seq`, [companyId, matterId]);
        return rows.map(recordOf);
      });
    },
  };
}
