// Why: the approved parts. A model chooses among these, and can add none. Each gets typed values that the server read.
import type { ReactNode } from "react";
import type { Dashboard, Shown } from "./layout.ts";

type Is<P extends Shown["part"]> = Extract<Shown, { part: P }>;
export type Open = { questions(): void; month(period: string): void; job(jobId: string): void };

const size = (amount: string | null) => (amount === null ? 0 : Number(amount)); // for lengths only: what is read is the exact text
const Money = ({ amount, currency }: { amount: string | null; currency: string }) => <>{amount === null ? "not known" : `${amount} ${currency}`}</>;
const Closed = ({ closed }: { closed: boolean }) => <>{closed ? "closed" : "not closed yet, so it can change"}</>;

function Frame({ title, source, gaps, children }: { title: string; source?: string; gaps?: string[]; children: ReactNode }) {
  return (
    <section className="part" aria-label={title}>
      <h2>{title}</h2>
      {children}
      {source && <p className="soft">{`From ${source}.`}</p>}
      {gaps && gaps.length > 0 && <ul className="soft gaps">{[...new Set(gaps)].map((g) => <li key={g}>{g}.</li>)}</ul>}
    </section>
  );
}

const Figure = ({ p, currency }: { p: Is<"figure">; currency: string }) => (
  <Frame title={`${p.title}, ${p.period}`} source={p.source} gaps={p.gaps}>
    <p className="big"><Money amount={p.amount} currency={currency} /></p>
    <p>The month is <Closed closed={p.closed} />.</p>
    {p.against && <p>{`${p.against.period}: `}<Money amount={p.against.amount} currency={currency} />{". Change: "}<Money amount={p.against.change} currency={currency} />.</p>}
  </Frame>
);

function Comparison({ p, currency }: { p: Is<"comparison">; currency: string }) {
  const most = Math.max(1, ...p.rows.flatMap((r) => [size(r.amount), size(r.before)]));
  const bar = (amount: string | null, kind: string) => <span aria-hidden="true" className={`bar ${kind}`} style={{ width: `${Math.max(0, (size(amount) / most) * 100)}%` }} />;
  return (
    <Frame title={`${p.title}, ${p.period}`} source={p.source} gaps={p.gaps}>
      <p>In all: <Money amount={p.total} currency={currency} />. The month is <Closed closed={p.closed} />.</p>
      {p.against && <p className="legend"><span><i className="now" />{p.period}</span><span><i className="then" />{p.against}</span></p>}
      {p.rows.length === 0 ? <p>Nothing is booked here. That isn't the same as none.</p> : (
        <table role="table">
          <thead role="rowgroup"><tr role="row"><th role="columnheader">What</th><th role="columnheader">{p.period}</th>{p.against && <th role="columnheader">{p.against}</th>}</tr></thead>
          <tbody role="rowgroup">{p.rows.map((r, i) => (
            <tr role="row" key={i}>
              <td role="cell">{r.name}{bar(r.amount, "now")}{p.against && bar(r.before, "then")}</td>
              <td role="cell" className="sum" data-name={p.period}><Money amount={r.amount} currency={currency} /></td>
              {p.against && <td role="cell" className="sum" data-name={p.against}><Money amount={r.before} currency={currency} /></td>}
            </tr>
          ))}</tbody>
        </table>
      )}
    </Frame>
  );
}

function Trend({ p, currency }: { p: Is<"trend">; currency: string }) {
  const sizes = p.points.map((x) => size(x.amount));
  const [top, bottom] = [Math.max(0, ...sizes), Math.min(0, ...sizes)];
  const share = (n: number) => `${(Math.abs(n) / (top - bottom || 1)) * 100}%`;
  const first = p.points[0]!, last = p.points.at(-1)!;
  return (
    <Frame title={`${p.title}, ${first.period} to ${last.period}`} source={p.source} gaps={p.gaps}>
      <div className="columns" role="img" aria-label={`${p.title} month by month. The numbers are in the table below.`}>
        {p.points.map((x) => (
          <div key={x.period} title={`${x.period}: ${x.amount === null ? "not known" : `${x.amount} ${currency}`}`}>
            <span className="room" style={{ height: share(top) }}>{size(x.amount) > 0 && <i className={x.closed ? "now" : "now open"} style={{ height: `${(size(x.amount) / top) * 100}%` }} />}</span>
            <span className="room below" style={{ height: share(bottom) }}>{size(x.amount) < 0 && <i className={x.closed ? "now" : "now open"} style={{ height: `${(size(x.amount) / bottom) * 100}%` }} />}</span>
          </div>
        ))}
      </div>
      <div className="ends soft" aria-hidden="true"><span>{first.period}</span><span>{last.period}</span></div>
      {p.points.some((x) => !x.closed) && <p className="soft">A pale column is a month that isn't closed, so it can change.</p>}
      <details>
        <summary>The numbers</summary>
        <table role="table">
          <thead role="rowgroup"><tr role="row"><th role="columnheader">Month</th><th role="columnheader">Amount</th><th role="columnheader">Closed</th></tr></thead>
          <tbody role="rowgroup">{p.points.map((x) => <tr role="row" key={x.period}><td role="cell">{x.period}</td><td role="cell" className="sum" data-name="Amount"><Money amount={x.amount} currency={currency} /></td><td role="cell" data-name="Closed">{x.closed ? "yes" : "no"}</td></tr>)}</tbody>
        </table>
      </details>
    </Frame>
  );
}

const MARK: Record<string, string> = { closed: "✓", not_started: "○", failed: "!", expired: "!", stopped: "!", needs_person: "!", sent_back: "!" };
const StatusBoard = ({ p, open, busy }: { p: Is<"status_board">; open: Open; busy: boolean }) => (
  <Frame title={p.title} source={p.source} gaps={p.gaps}>
    <ul className="list">{p.months.map((m) => (
      <li key={m.period}>
        <span><span aria-hidden="true">{MARK[m.status] ?? "…"} </span><strong>{m.period}</strong>{` ${m.says}.`}</span>
        {m.jobId && m.status !== "closed" && <button disabled={busy} onClick={() => open.job(m.jobId!)} aria-label={`Look at ${m.period} now`}>Look now</button>}
      </li>
    ))}</ul>
  </Frame>
);

const ToDo = ({ p, open, busy }: { p: Is<"to_do">; open: Open; busy: boolean }) => (
  <Frame title={`${p.title}: ${p.count}`} source={p.source} gaps={p.gaps}>
    {p.count === 0 ? <p>Nothing waits.</p> : (
      <ul className="list">{p.items.map((i) => (
        <li key={i.id}>
          <span>{i.label}{i.detail && <span className="soft">{` ${i.detail}`}</span>}</span>
          <button disabled={busy} onClick={() => (p.kind === "open_questions" ? open.questions() : open.month(i.id))} aria-label={`Open: ${i.label}`}>Open</button>
        </li>
      ))}</ul>
    )}
    {p.count > p.items.length && <p>{`${p.count - p.items.length} more come after these.`}</p>}
  </Frame>
);

export function Overview({ view, open, busy }: { view: Dashboard; open: Open; busy: boolean }) {
  const { currency } = view;
  return (
    <div data-review="overview">
      {view.parts.map((p, i) => {
        switch (p.part) {
          case "figure": return <Figure key={i} p={p} currency={currency} />;
          case "comparison": return <Comparison key={i} p={p} currency={currency} />;
          case "trend": return <Trend key={i} p={p} currency={currency} />;
          case "status_board": return <StatusBoard key={i} p={p} open={open} busy={busy} />;
          case "to_do": return <ToDo key={i} p={p} open={open} busy={busy} />;
          default: return <Frame key={i} title={p.title}><p>{`Not shown: ${p.why}.`}</p></Frame>;
        }
      })}
      <p className="soft">{`Read on ${view.readAt.slice(0, 10)}.`}</p>
    </div>
  );
}
