// Why: the same review on our own page, for someone who comes from an emailed link. A plain form, no script.
import { renderToStaticMarkup } from "react-dom/server";
import { ApprovalReview } from "./review.tsx";
import { STYLE } from "./style.ts";
import type { ApprovalView } from "./view.ts";

export const approvalHtml = (view: ApprovalView, payloadHash: string): string => `<style>:root{color-scheme:light dark}${STYLE}</style>${renderToStaticMarkup(
  <div className="cb">
    <ApprovalReview view={view}>
      <form method="post">
        <input type="hidden" name="payloadHash" value={payloadHash} />
        <label>Note<textarea name="note" maxLength={500} /></label>
        <label>About how many minutes did checking take? You may leave it empty.<input type="number" name="minutes" min={0} max={600} /></label>
        <button className="main" name="decision" value="approve">Approve and sign</button>
        <button name="decision" value="reject">Send back</button>
      </form>
    </ApprovalReview>
  </div>,
)}`;
