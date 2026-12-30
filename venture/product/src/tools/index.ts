// Why: the one list of tools. A face shows these, and adds none of its own.
import { answerQuestionTool, approveClose, askOwner, decideClose, postEntries, recordExpense, requestApproval, reviewClose, saveReviewDraft, sendBill } from "./acting.ts";
import { findDoublePayments } from "./doubles.ts";
import { getJobStatus, noteOnCase, readCaseTool, startCloseTool } from "./closing.ts";
import { askBooks, getCloseStatus, listExceptions, listOpenQuestions, listTransactions, matchLines, searchDocuments, showDashboard, suggestCategory } from "./reading.ts";

const shared = [getCloseStatus, askBooks, listOpenQuestions, listExceptions, findDoublePayments, listTransactions, searchDocuments, recordExpense, startCloseTool];

/** What our own worker works with. */
export const tools = [...shared, matchLines, suggestCategory, askOwner, readCaseTool, noteOnCase, requestApproval, postEntries];

/** What a person's own AI app gets: what a person would ask for, and nothing that waits for days or belongs to the worker's own job. */
export const connectorTools = [...shared, showDashboard, getJobStatus, answerQuestionTool, sendBill, reviewClose, approveClose, saveReviewDraft, decideClose];
