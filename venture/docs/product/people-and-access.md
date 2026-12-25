# People and access

| | Owner | Reviewer (accountant) | Viewer |
| --- | --- | --- | --- |
| Totals and reports | yes | yes | yes, without accounts marked private |
| Single payments and papers | yes | yes | no |
| Start a close, answer questions, record an expense | yes | no | no |
| Sign or send back a month | **no** | yes | no |
| Invite people, settings, keys, the plan | yes | no | no |

- **Take somebody out** on the home page, and they are out at once, everywhere.
- **"Access"** shows who signed in, joined or left, connected an app or made a key, and each decision about your books. We ask you once a month to look at the list of people.
- A person can be in several shops. They choose one after signing in, and see only that one.

## Your own identity provider

For companies with one: OpenID Connect or SAML. An owner sets it up under "Your company's own sign-in". You show that the email domain is yours with a DNS record. Your people then choose "Sign in with my company" and join as viewers.

**Good to know:** codes by email keep working. When somebody leaves, remove them here too. We don't hear of it from your provider, and an open session lasts up to seven days. Somebody who is also in another shop signs in with a code.
