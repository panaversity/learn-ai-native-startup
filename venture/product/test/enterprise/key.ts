// Why: a made-up company's identity provider signs its SAML answers. Its key is made anew for each run, so none is in Git.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function idpPair(): { TEST_IDP_KEY: string; TEST_IDP_CERT: string } {
  const dir = mkdtempSync(join(tmpdir(), "closebook-idp-"));
  try {
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=made-up-idp", "-keyout", join(dir, "key"), "-out", join(dir, "cert")], { stdio: "ignore" });
    return { TEST_IDP_KEY: readFileSync(join(dir, "key"), "utf8"), TEST_IDP_CERT: readFileSync(join(dir, "cert"), "utf8") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
