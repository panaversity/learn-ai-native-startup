/** Who is calling. Built only by the tenant module, never from input or the model. */
export type Caller = {
  userId: string;
  companyId: string;
  role: import("./roles.js").Role;
};
