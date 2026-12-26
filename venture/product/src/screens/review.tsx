// Why: the month as a person checks it. The screen in a chat and the page behind a link draw it with this one component.
// React shows every value as text, so nothing in a record can run.
import type { ReactNode } from "react";
import type { ApprovalView } from "./view.ts";

/** `children` is how this face lets the person decide. */
export function ApprovalReview({ view, children }: { view: ApprovalView; children?: ReactNode }) {
  const { bank, openLines, booked, entries } = view;
  return (
    <div data-review="approval">
      <p>It needs you because: {view.reason}.</p>
      {bank && <p>{`Bank: starts at ${bank.opening} ${bank.currency}, ends at ${bank.closing} ${bank.currency}.`}</p>}
      {view.receipt && <p>{`Receipt: ${view.receipt}`}</p>}
      {openLines.length > 0 && (
        <section>
          <h2>{`Still open: ${openLines.length}`}</h2>
          <table role="table">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">Bank line</th><th role="columnheader">Why it is open</th></tr></thead>
            <tbody role="rowgroup">{openLines.map((l, i) => <tr role="row" key={i}><td role="cell">{l.line}</td><td role="cell" data-name="Why">{l.why}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      {booked.length > 0 && <Entries title={`Recorded during the month: ${view.bookedCount}`} note="They are in the books already. Small ones were recorded without anyone checking them." entries={booked} />}
      {view.records ? view.records.map((r) => <Records key={r.title} {...r} />) : <Entries title={`Entries: ${view.entryCount}`} entries={entries} />}
      {children}
    </div>
  );
}

const Entries = ({ title, note, entries }: { title: string; note?: string; entries: ApprovalView["entries"] }) => (
  <section>
    <h2>{title}</h2>
    {note && <p className="soft">{note}</p>}
    <table role="table">
      <thead role="rowgroup"><tr role="row">{["Date", "What", "From", "Into", "Amount"].map((h) => <th role="columnheader" key={h}>{h}</th>)}</tr></thead>
      <tbody role="rowgroup">
        {entries.map((e, i) => (
          <tr role="row" key={i}><td role="cell">{e.date}</td><td role="cell">{e.what}</td><td role="cell" data-name="From">{e.from}</td><td role="cell" data-name="Into">{e.into}</td><td role="cell" className="sum" data-name="Amount">{e.amount}</td></tr>
        ))}
      </tbody>
    </table>
  </section>
);

const Records = ({ title, rows: [head = [], ...rows] }: { title: string; rows: string[][] }) => (
  <section>
    <h2>{title}</h2>
    {rows.length > 0 && (
      <table role="table">
        <thead role="rowgroup"><tr role="row">{head.map((h) => <th role="columnheader" key={h}>{h}</th>)}</tr></thead>
        <tbody role="rowgroup">{rows.map((r, i) => <tr role="row" key={i}>{r.map((c, j) => <td role="cell" key={j} data-name={head[j]}>{c}</td>)}</tr>)}</tbody>
      </table>
    )}
  </section>
);
