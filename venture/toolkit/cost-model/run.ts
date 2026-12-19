// Prints the typical month and the sensitivity table (npm run month).
import { contribution, costMonth, sensitivity, TYPICAL_SHOP, PRICES } from "./model.ts";

const rs = (n: number) => `Rs ${n.toFixed(0)}`;
const c = costMonth(TYPICAL_SHOP);
console.log(`Typical shop, one month (prices read ${PRICES.readOn}, Rs ${PRICES.pkrPerUsd.value}/$)`);
for (const p of c.byPart) console.log(`  ${p.name.padEnd(36)} model ${rs(p.modelPkr).padStart(8)}   WhatsApp msgs ${p.messages}`);
console.log(`  model calls        ${rs(c.modelPkr)}`);
console.log(`  WhatsApp (${c.whatsappMessages} msgs) ${rs(c.whatsappPkr)}`);
console.log(`  runtime            ${rs(c.runtimePkr)}`);
console.log(`  partner's review   ${rs(c.reviewPkr)}`);
console.log(`  TOTAL COST         ${rs(c.totalPkr)}`);
console.log(`  price              ${rs(TYPICAL_SHOP.pricePkrPerMonth.value)}`);
console.log(`  CONTRIBUTION I     ${rs(contribution(TYPICAL_SHOP))}\n`);
console.log("Sensitivity (contribution when each assumption is halved / doubled), biggest swing first:");
for (const r of sensitivity(TYPICAL_SHOP)) console.log(`  ${r.assumption.padEnd(30)} half ${rs(r.half).padStart(8)}   double ${rs(r.double).padStart(8)}   swing ${rs(r.swing)}`);
