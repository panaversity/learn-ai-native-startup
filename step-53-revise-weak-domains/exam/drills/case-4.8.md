# Case Drill 4.8 — The Product as an MCP Connector

A startup exposes "FieldFix," a maintenance assistant, as an MCP server for AI apps. They copy tool code from their worker into a second repo for MCP. 

Design:
- MCP endpoint keeps session state in memory and assumes one long-lived server process.
- Tool: `doThing(input: any)` description: "Does stuff." No annotations.
- Errors return "500 internal error".
- Auth: API key passed as tool argument `api_key`; company also passed as `company_id`.

## Exhibit
| Issue | Observation |
|---|---|
| Tool drift | Worker tool checks role; MCP copy doesn't |
| Restart | Session lost; connector fails |
| Model misuse | Tool called for wrong task; no guidance |
| Data leak risk | `company_id` and `api_key` visible in tool args |

Harmless-looking detail: the MCP server responded fast in local tests.

## Question
What is wrong, and what should the founder do?

## My dignosis
1. What is wrong?
- Duplicated tool code: Worker and MCP implementations are separate, so their permissions and business rules can drift. The MCP copy has already lost the worker's role checks.
- In-memory sessions: Session state disappears when the server restarts. The design incorrectly assumes one continuously running process.
- Vague tool definition: doThing(input: any) and "Does stuff" do not explain what the tool does or what input it expects.
- Missing annotations: The model receives no useful guidance about the tool's behavior, purpose, or potential side effects.
- Generic errors: Returning only "500 internal error" gives clients little useful information for safe recovery or troubleshooting.
- Credentials exposed as arguments: api_key and company_id are model-visible inputs. The model should not choose credentials or determine tenant identity.
2. Why does it matter?
- Different interfaces can enforce different security rules.
- Server restarts can interrupt connector sessions.
- The model may select the wrong tool or provide invalid inputs.
- Credentials and tenant information may be exposed or manipulated.
- Generic errors make failures difficult to diagnose and recover from.
3. What should the founder do?
1. One source of truth: Share one governed tool implementation between the Worker and MCP server. Both should use the same authorization and business rules.
2. Reliable session handling: Use an appropriate durable session mechanism or a stateless design where possible. Do not depend on one long-lived process.
3. Clear tool schemas: Define specific tool names, typed inputs, validation, and meaningful descriptions.
4. Useful annotations: Describe tool behavior and side effects accurately so AI clients can select tools appropriately.
5. Safe errors: Return structured, actionable error codes and messages without exposing secrets, stack traces, or internal details.
6. Trusted authentication: Authenticate through a verified connection or session. Derive company identity from trusted server-side context, not model-provided arguments.
4. What is the harmless-looking detail?

Fast local tests only demonstrate that the connector responds quickly in a limited environment.

They do not prove:
- Sessions survive restarts.
- Permissions are consistent.
- Concurrent requests work safely.
- Authentication is secure.
- Failures recover correctly.