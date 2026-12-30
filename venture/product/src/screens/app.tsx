// Why: the review screen inside an AI app. It decides nothing itself: each click is a tool call, which our server checks.
import { type App, useApp, useHostStyles } from "@modelcontextprotocol/ext-apps/react";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { type Open, Overview } from "./dashboard.tsx";
import type { Dashboard } from "./layout.ts";
import { ApprovalReview } from "./review.tsx";
import type { ApprovalView, Choice, Draft, QuestionsView, QuestionView } from "./view.ts";

type Result = Awaited<ReturnType<App["callServerTool"]>>;
type Month = { readAt: string; period: string; url: string; approval: ApprovalView };
type Data = { kind: "questions"; view: QuestionsView } | { kind: "month"; view: Month; ticket: string | null } | { kind: "overview"; view: Dashboard } | { kind: "message"; text: string };
type Say = { done?: string | undefined; bad?: string | undefined };

const OLD_MS = 5 * 60_000; // a chat can be opened again days later, with the answer it had then
const SAVE_MS = 500;
const words = (r: Result) => (r.content[0]?.type === "text" ? r.content[0].text : "Something went wrong.");

function read(r: Result): Data {
  const facts = r.structuredContent as Partial<QuestionsView & Month & Dashboard> | undefined;
  if (r.isError || !facts) return { kind: "message", text: words(r) };
  if (facts.questions) return { kind: "questions", view: facts as QuestionsView };
  if (facts.approval) return { kind: "month", view: facts as Month, ticket: (r._meta?.["closebook/screen"] as { ticket?: string } | undefined)?.ticket ?? null };
  if (facts.parts) return { kind: "overview", view: facts as Dashboard };
  return { kind: "message", text: words(r) };
}

async function call(app: App, name: string, args: Record<string, unknown>): Promise<Result> {
  try {
    return await app.callServerTool({ name, arguments: args });
  } catch {
    return { content: [{ type: "text", text: "The connection failed. Look again before you try once more." }], isError: true };
  }
}
/** The model hears that something happened. What a person wrote stays between them and us. */
const tellChat = (app: App, text: string) => app.updateModelContext({ content: [{ type: "text", text }] }).catch(() => undefined);

function Screen() {
  const [data, setData] = useState<Data | null>(null);
  const [say, setSay] = useState<Say>({});
  const [first, setFirst] = useState<Result | null>(null);
  const [overview, setOverview] = useState<Dashboard | null>(null); // where someone came from, to go back to
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLElement>(null);
  const { app, error } = useApp({ appInfo: { name: "closebook-review", version: "1.0.0" }, capabilities: {}, onAppCreated: (a) => { a.addEventListener("toolresult", (r) => setFirst(r as Result)); } });
  useHostStyles(app, app?.getHostContext());

  const load = async (from: Data): Promise<Data> =>
    from.kind === "message" || !app ? from
      : read(from.kind === "questions" ? await call(app, "list_open_questions", {}) : from.kind === "month" ? await call(app, "review_close", { period: from.view.period }) : await call(app, "show_dashboard", from.view.asked));
  const refresh = async (from: Data) => setData(await load(from));
  /** Goes to another screen. The keyboard and a screen reader go with it. */
  const go = async (next: () => Promise<Data>, from: Dashboard | null) => {
    setBusy(true);
    setSay({});
    const got = await next();
    setBusy(false);
    if (got.kind === "message") return setSay({ bad: got.text });
    setOverview(from);
    setData(got);
    top.current?.focus();
  };
  const openFrom = (view: Dashboard): Open => ({
    questions: () => void go(async () => read(await call(app!, "list_open_questions", {})), view),
    month: (period) => void go(async () => read(await call(app!, "review_close", { period })), view),
    job: async (jobId) => {
      setBusy(true);
      setSay({});
      const out = await call(app!, "get_job_status", { jobId });
      setSay(out.isError ? { bad: words(out) } : { done: String((out.structuredContent as { message?: string }).message ?? words(out)) });
      setBusy(false);
    },
  });
  useEffect(() => {
    if (!app || !first) return;
    const got = read(first);
    if (got.kind !== "message" && Date.now() - Date.parse(got.view.readAt) > OLD_MS) void refresh(got);
    else setData(got);
  }, [app, first]);

  return (
    <main className="cb" ref={top} tabIndex={-1}>
      {overview && data?.kind !== "overview" && <button disabled={busy} onClick={() => void go(() => load({ kind: "overview", view: overview }), null)}>Back to the overview</button>}
      {error ? <p>This screen couldn't start. Ask in the chat instead.</p> : !data || !app ? <p>Loading…</p>
        : data.kind === "message" ? <p>{data.text}</p>
        : data.kind === "overview" ? (
          <>
            <h1>Overview</h1>
            <Overview view={data.view} open={openFrom(data.view)} busy={busy} />
            <button disabled={busy} onClick={() => void go(() => load(data), null)}>Look again</button>
          </>
        )
        : data.kind === "questions" ? <Questions app={app} view={data.view} say={setSay} refresh={() => refresh(data)} />
        : <MonthReview key={data.view.approval.proposalId} app={app} month={data.view} ticket={data.ticket} say={setSay} refresh={() => refresh(data)} />}
      <div role="status">{say.done && <p>{say.done}</p>}</div>
      <div role="alert">{say.bad && <p className="bad">{say.bad}</p>}</div>
    </main>
  );
}

type Part = { app: App; say(s: Say): void; refresh(): Promise<void> };

function Questions({ app, view, say, refresh }: Part & { view: QuestionsView }) {
  const [mine, setMine] = useState<Record<string, Draft | null>>({});
  const [busy, setBusy] = useState(false);
  const [away, setAway] = useState(false); // they went to our page to send a photo
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const chosen = (q: QuestionView): Draft | null => {
    const draft = q.id in mine ? mine[q.id]! : q.draft;
    return draft?.choice === "suggestion" && !q.suggestion ? null : draft; // the suggestion they picked is gone
  };
  const answerOf = (q: QuestionView): string => {
    const d = chosen(q);
    return d?.choice === "suggestion" ? q.suggestion!.answer : d?.choice === "unknown" ? "I don't know" : (d?.text ?? "").trim();
  };
  const choose = (q: QuestionView, draft: Draft, wait: number) => {
    setMine((m) => ({ ...m, [q.id]: draft }));
    clearTimeout(timers.current.get(q.id));
    timers.current.set(q.id, setTimeout(() => {
      timers.current.delete(q.id);
      // One after another, so that an older choice never lands on a newer one.
      saving.current = saving.current.then(async () => {
        const out = await call(app, "save_review_draft", { questionId: q.id, ...draft });
        if (out.isError) say({ bad: `Your choice isn't saved for later: ${words(out)}` });
      });
    }, wait));
  };
  const ready = view.questions.filter((q) => answerOf(q));

  const send = async () => {
    setBusy(true);
    say({});
    for (const timer of timers.current.values()) clearTimeout(timer);
    timers.current.clear();
    await saving.current;
    let sent = 0;
    const bad: string[] = [];
    for (const q of ready) {
      const out = await call(app, "answer_question", { questionId: q.id, answer: answerOf(q) });
      if (out.isError) bad.push(`${q.question} ${words(out)}`);
      else sent += 1;
    }
    await refresh();
    say({ done: sent ? `${sent} ${sent === 1 ? "answer" : "answers"} sent.` : undefined, bad: bad.join(" ") || undefined });
    setBusy(false);
    if (sent) void tellChat(app, `On the review screen, the owner sent ${sent} answers. Use list_open_questions to see what still waits.`);
  };

  // A photo can't be sent from inside an AI app, so our page takes it.
  const bill = async (q: QuestionView) => {
    say({});
    const out = await call(app, "send_bill", { questionId: q.id });
    if (out.isError) return say({ bad: words(out) });
    const { url } = out.structuredContent as { url: string };
    const opened = await app.openLink({ url }).catch(() => ({ isError: true }));
    if (opened.isError) say({ bad: `Your app didn't open the page. Copy this address: ${url}` });
    else say({ done: "Send the photo on the page that opened. Then press Look again." });
    setAway(true);
  };

  const { questions, mayAnswer, more } = view;
  if (!questions.length) return <h1>Nothing waits for an answer</h1>;
  return (
    <>
      <h1>{`Questions about the books: ${questions.length + more}`}</h1>
      <p className="soft">{mayAnswer ? "Your choices are kept until you send them. You can go on later." : "Only the owner can answer these."}</p>
      {questions.map((q) => {
        const now = chosen(q);
        const pick = (choice: Choice, label: string, described?: string) => (
          <label className="pick">
            <input type="radio" name={q.id} checked={now?.choice === choice} disabled={busy} aria-describedby={described} onChange={() => choose(q, { choice, text: choice === "change" ? (now?.text ?? "") : null }, choice === "change" ? SAVE_MS : 0)} />
            <span>{label}</span>
          </label>
        );
        return (
          <fieldset key={q.id}>
            <legend>{q.question}</legend>
            {q.amount && !q.question.includes(q.amount) && <p className="soft">{`${q.date}, ${q.amount} ${q.currency}, ${q.reference}`}</p>}
            {mayAnswer && (
              <>
                {q.billWanted && <button disabled={busy} aria-label={`Send a photo of the bill: ${q.question}`} onClick={() => void bill(q)}>Send a photo of the bill</button>}
                {q.suggestion && <>{pick("suggestion", `Use: ${q.suggestion.answer}`, `why-${q.id}`)}<p className="soft" id={`why-${q.id}`}>{q.suggestion.why}</p></>}
                {pick("change", q.billWanted ? "No bill. Write what it was for" : q.suggestion ? "Write another answer" : "Write an answer")}
                {now?.choice === "change" && <label>Your answer<textarea rows={2} maxLength={2000} value={now.text ?? ""} disabled={busy} onChange={(e) => choose(q, { choice: "change", text: e.currentTarget.value }, SAVE_MS)} /></label>}
                {pick("unknown", "I don't know")}
              </>
            )}
          </fieldset>
        );
      })}
      {away && <button disabled={busy} onClick={() => void refresh()}>Look again</button>}
      {more > 0 && <p>{`${more} more come after these.`}</p>}
      {mayAnswer && <button className="main" disabled={busy || !ready.length} onClick={() => void send()}>{busy ? "Sending…" : ready.length ? `Send ${ready.length} ${ready.length === 1 ? "answer" : "answers"}` : "Send answers"}</button>}
    </>
  );
}

function MonthReview({ app, month, ticket, say, refresh }: Part & { month: Month; ticket: string | null }) {
  const [note, setNote] = useState("");
  const [minutes, setMinutes] = useState("");
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState<"open" | "busy" | "done">("open");
  const working = useRef(false); // a second click can come before the button is drawn as disabled
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) back.current?.focus(); }, [asking]);
  const { approval, period, url } = month;

  const decide = async (decision: "approve" | "reject") => {
    if (working.current) return;
    working.current = true;
    setState("busy");
    say({});
    const out = await call(app, "decide_close", { proposalId: approval.proposalId, decision, note: note.trim(), minutes: /^\d{1,3}$/.test(minutes) && Number(minutes) <= 600 ? Number(minutes) : null, ticket });
    working.current = false;
    setAsking(false);
    if (out.isError) return say({ bad: words(out) }), setState("open");
    setState("done");
    say({ done: decision === "approve" ? `You approved ${period}. It is being booked now.` : `You sent ${period} back.` });
    void tellChat(app, `On the review screen, the accountant ${decision === "approve" ? "approved" : "sent back"} ${period}. Use get_close_status to see where it stands.`);
  };
  const open = async () => {
    const out = await app.openLink({ url }).catch(() => ({ isError: true }));
    if (out.isError) say({ bad: `Your app didn't open the page. Copy this address: ${url}` });
  };

  return (
    <>
      <h1>{approval.title}</h1>
      <ApprovalReview view={approval}>
        {approval.leftOut > 0 && <p>{`${approval.leftOut} more don't fit here. You can sign only where you see all of them.`}</p>}
        {!ticket && <button className="main" onClick={() => void open()}>{approval.leftOut > 0 ? "Open the full list on our page" : "Open our page to sign"}</button>}
        {ticket && state !== "done" && (
          <>
            <label>Note<textarea rows={2} maxLength={500} value={note} disabled={state === "busy"} onChange={(e) => setNote(e.currentTarget.value)} /></label>
            <label>About how many minutes did checking take? You may leave it empty.<input type="number" min={0} max={600} value={minutes} disabled={state === "busy"} onChange={(e) => setMinutes(e.currentTarget.value)} /></label>
            {asking ? (
              <div className="box" role="group" aria-label="Sign">
                <p>{`Sign ${period}? A closed month can't be changed. ${approval.openLines.length ? `${approval.openLines.length} still open.` : "Nothing is open."}`}</p>
                <button ref={back} disabled={state === "busy"} onClick={() => setAsking(false)}>No, go back</button>
                <button className="main" disabled={state === "busy"} onClick={() => void decide("approve")}>{`Yes, sign ${period}`}</button>
              </div>
            ) : (
              <>
                <button className="main" disabled={state === "busy"} onClick={() => setAsking(true)}>Approve and sign</button>
                <button disabled={state === "busy"} onClick={() => void decide("reject")}>Send back</button>
                <button disabled={state === "busy"} onClick={() => void refresh()}>Look again</button>
              </>
            )}
          </>
        )}
      </ApprovalReview>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Screen />);
