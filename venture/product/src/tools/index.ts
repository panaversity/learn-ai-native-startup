// Why: the one list of tools. A face shows these, and adds none of its own.
import { askOwner, postEntries, recordExpense, requestApproval } from "./acting.ts";
import { noteOnCase, readCaseTool, startCloseTool } from "./closing.ts";
import { listTransactions, matchLines, suggestCategory } from "./reading.ts";

export const tools = [listTransactions, matchLines, suggestCategory, askOwner, recordExpense, startCloseTool, readCaseTool, noteOnCase, requestApproval, postEntries];
