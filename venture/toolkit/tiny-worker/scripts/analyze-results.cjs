const r = require("../results.json");
const rows = r.results.results;
for (const label of ["frontier", "economy"]) {
  console.log(`\n== ${label} ==`);
  for (const x of rows.filter((y) => y.provider?.label === label)) {
    const out = x.response?.output ?? "";
    const cat = out.match(/"category"\s*:\s*"([^"]+)"/)?.[1] ?? "-";
    const err = x.error ? String(x.error).split("\n")[0].slice(0, 90) : "";
    console.log(x.vars?.id, "expected=" + x.vars?.expected, "got=" + cat, err ? "ERR: " + err : x.success ? "PASS" : "FAIL");
  }
}
