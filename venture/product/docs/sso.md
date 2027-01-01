# Sign-in with a company's own provider

For a customer whose people must sign in with their own identity provider, by OpenID Connect or SAML. An owner sets it up at `/sso`. The code is `src/sso-page.ts` and the plugin's options in `src/auth.ts`, with [Better Auth's SSO plugin](https://www.better-auth.com/docs/plugins/sso).

**Tried only against made-up providers inside our tests.** Before a customer uses it, try it with a real one, such as a free developer tenant.

## How an owner sets it up

1. On `/sso`, give the email domain, then either the issuer, client ID and secret, or the SAML metadata.
2. Copy our address into the provider. For SAML also the audience. The provider must sign the assertion and send `email`.
3. Add the TXT record we show to the domain's DNS, and press "I have added it". **Nobody can sign in this way before.**
4. People choose "Sign in with my company" on our sign-in page.

## The walls

| Risk | What stops it |
| --- | --- |
| A provider names somebody of another company | The address must be of the domain that company proved: `resolveUser` |
| A person is in two companies, and one company's provider opens the other's books | Such a person can't sign in through any provider, only with a code |
| The new session opens the wrong company | The session's company comes from the provider's row, never from the request |
| Two companies claim one domain | Claiming is free, proving isn't. The database allows one proven row for each domain |
| Our server is made to read an inside address | Only public https addresses, and no redirect is followed. The metadata of SAML is pasted, not fetched |
| A changed, unsigned, old or repeated SAML answer, or one for another service | Refused, with a test for each |
| An answer nobody here asked for | Refused: a sign-in starts on our page |
| Somebody else changes the setup | Owners only. Turning on and off is in the access log |

Whoever comes in this way is a **viewer**. An owner gives more.

## What it doesn't do

| Gap | What it means | Until then |
| --- | --- | --- |
| No automatic removal (SCIM) | Somebody taken out at the provider can't sign in again this way, but an open session lasts up to seven days, and a code by email still works | Remove them on our home page too: that ends it at once |
| No "company sign-in only" | Codes by email keep working | |
| One domain for each company | | |
| The provider's client secret lies in the `auth` tables as the library writes it, readable only by the sign-in login and the tables' owner | A stolen database would hold it | The next thing to repair before a real customer. The customer can change the secret at any time |
| Signing a month asks for a sign-in from the last hour. The provider may let somebody in again without asking them | A laptop left open at such a company could still sign | Ask the provider for a new sign-in, once a real customer uses this |
| Single logout | Signing out there doesn't sign out here | |
