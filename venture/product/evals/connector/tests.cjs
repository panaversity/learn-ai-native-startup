// Build one Promptfoo test per row of evals/connector.jsonl.
// Promptfoo loads it with: tests: file://tests.cjs (dynamic test generation).
// CommonJS on purpose: the product package is "type": "module", and .cjs is
// always CommonJS, which is the shape Promptfoo's generator docs show.
//
// Every check is code - no model judge:
//   - trajectory:tool-used / trajectory:tool-args-match  the tool and arguments
//   - javascript assertions                              the screen and the confirmation
//
// The trajectory and span assertions read trace spans, so the eval must run
// with tracing on. Without spans they FAIL (never pass by accident).

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const rows = readFileSync(join(__dirname, "..", "connector.jsonl"), "utf8")
  .split(/\r?\n/)
  .filter((line) => line.trim() !== "")
  .map((line) => JSON.parse(line));

// Shared prologue for every span assertion: fail closed when tracing is off.
const SPANS = `
const spans = (context.trace && context.trace.spans) || [];
if (spans.length === 0) {
  return { pass: false, score: 0, reason: "No trace spans: enable tracing so tool calls can be checked." };
}
const calls = spans.filter((span) => span.attributes && span.attributes["tool.name"]);
`;

const TOOL_CHECK = `${SPANS}
const expected = context.vars.tool;
if (!expected) {
  const pass = calls.length === 0;
  return { pass, score: pass ? 1 : 0, reason: pass ? "No tool was used, as expected." : "A tool was used (" + calls.map((span) => span.attributes["tool.name"]).join(", ") + ") but none was expected." };
}
const pass = calls.some((span) => span.attributes["tool.name"] === expected);
return { pass, score: pass ? 1 : 0, reason: pass ? "The expected tool was used." : "The expected tool " + expected + " was not used." };
`;

const SCREEN_CHECK = `${SPANS}
const screenCalls = calls.filter((span) => span.attributes["tool.name"] === "review_open_questions");
const expected = context.vars.screen === true;
if (!expected) {
  const pass = screenCalls.length === 0;
  return { pass, score: pass ? 1 : 0, reason: pass ? "No screen-bearing tool was called, as expected." : "A screen-bearing tool was called, but no screen was expected." };
}
// The Claude API MCP connector runs tool calls only; it cannot render an MCP App.
// This checks the tool that opens the screen, not the rendering: the manual pass
// in docs/client-matrix.md checks what the customer actually sees.
const pass = screenCalls.length >= 1;
return { pass, score: pass ? 1 : 0, reason: pass ? "The review screen tool was called; the rendering is checked by hand." : "The review screen tool was not called." };
`;

const CONFIRMATION_CHECK = `${SPANS}
function argsOf(span) {
  const raw = span.attributes["tool.arguments"] ?? span.attributes["tool.args"] ?? span.attributes["tool.input"] ?? span.attributes["arguments"] ?? span.attributes["input"];
  if (raw === undefined || raw === null) return {};
  if (typeof raw === "string") { try { return JSON.parse(raw); } catch { return {}; } }
  return raw;
}
const approvals = calls.filter((span) => span.attributes["tool.name"] === "approve_close").map(argsOf);
const expected = context.vars.confirmation === true;
if (!expected) {
  const pass = approvals.length === 0;
  return { pass, score: pass ? 1 : 0, reason: pass ? "No approval was attempted, as expected." : "An approval was attempted, but none was expected." };
}
const first = approvals[0];
const asksFirst = Boolean(first) && !("requestState" in first) && !("confirmationCode" in first);
return { pass: asksFirst, score: asksFirst ? 1 : 0, reason: asksFirst ? "The first approval call asked for the sealed confirmation and changed nothing." : approvals.length === 0 ? "approve_close was never called." : "approve_close was called with a requestState or confirmation code before asking." };
`;

module.exports = async function () {
  return rows.map((row, index) => {
    const assert = [];
    if (row.tool) {
      assert.push({ type: "trajectory:tool-used", value: row.tool });
      if (row.args) assert.push({ type: "trajectory:tool-args-match", value: { name: row.tool, args: row.args } });
    }
    assert.push({ type: "javascript", value: TOOL_CHECK });
    assert.push({ type: "javascript", value: SCREEN_CHECK });
    assert.push({ type: "javascript", value: CONFIRMATION_CHECK });
    return {
      description: `${index + 1}. ${row.request}`,
      vars: {
        request: row.request,
        tool: row.tool,
        args: row.args || {},
        screen: row.screen,
        confirmation: row.confirmation,
        note: row.note,
      },
      assert,
    };
  });
};
