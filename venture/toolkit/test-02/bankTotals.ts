export interface BankLine {
  date: string;
  description: string;
  amount: number;
}

function parseLine(line: string): BankLine {
  const [date = "", description = "", amount = "0"] = line.split(",");
  return {
    date: date.trim(),
    description: description.trim(),
    amount: Number(amount),
  };
}

export function parseBankLines(csv: string): BankLine[] {
  return csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(1)
    .map(parseLine);
}

export function totalByMonth(lines: BankLine[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const line of lines) {
    const month = line.date.slice(0, 7);
    totals[month] = (totals[month] ?? 0) + line.amount;
  }
  return totals;
}

export function bankTotals(csv: string): Record<string, number> {
  return totalByMonth(parseBankLines(csv));
}

export default bankTotals;
