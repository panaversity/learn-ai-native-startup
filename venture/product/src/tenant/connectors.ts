// Step 30: every connector a worker uses on a customer's behalf uses that
// customer's own credentials, stored per company, resolved from the assignment's
// company - never shared, and never passed through the model.

import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";

export const connectorSchema = z.enum(["bank-feed", "quickbooks", "xero", "email", "whatsapp"]);
export type Connector = z.infer<typeof connectorSchema>;

export type ConnectorCredential = {
  companyId: string;
  connector: Connector;
  /** A reference to the secret store entry, never the secret itself. */
  credentialRef: string;
  connectedAt: string;
  revokedAt: string | null;
};

export interface ConnectorStore {
  save(row: ConnectorCredential): Promise<void>;
  get(companyId: string, connector: Connector): Promise<ConnectorCredential | undefined>;
  list(companyId: string): Promise<ConnectorCredential[]>;
  revoke(companyId: string, connector: Connector, at: string): Promise<boolean>;
}

export function memoryConnectorStore(): ConnectorStore {
  const rows = new Map<string, ConnectorCredential>();
  const key = (companyId: string, connector: string) => `${companyId}|${connector}`;
  return {
    async save(row) {
      rows.set(key(row.companyId, row.connector), { ...row });
    },
    async get(companyId, connector) {
      return rows.get(key(companyId, connector));
    },
    async list(companyId) {
      return [...rows.values()].filter((row) => row.companyId === companyId);
    },
    async revoke(companyId, connector, at) {
      const row = rows.get(key(companyId, connector));
      if (!row || row.revokedAt) return false;
      rows.set(key(companyId, connector), { ...row, revokedAt: at });
      return true;
    },
  };
}

/**
 * The one way a worker gets a customer's connection: from the caller's company.
 * A worker for company A asking with company B's caller gets B's (it IS B's caller),
 * but an assignment can never present another company: the caller is built by the
 * tenant module. A caller asking for a connector of a company it isn't signed in to
 * is refused here too.
 */
export async function connectorFor(caller: Caller, connector: Connector, store: ConnectorStore, assignmentCompanyId: string): Promise<ConnectorCredential> {
  if (assignmentCompanyId !== caller.companyId) {
    throw new Refused("not-yours", "This assignment belongs to another company.");
  }
  const row = await store.get(caller.companyId, connector);
  if (!row || row.revokedAt) throw new Refused("not-connected", `No active ${connector} connection for your company.`);
  return row;
}
