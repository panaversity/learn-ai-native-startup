// Only the tests have this: the database owner's address, for putting made-up shops in.
declare namespace Cloudflare {
  interface Env {
    OWNER_URL: string;
  }
}
