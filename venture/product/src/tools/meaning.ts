// Why: what each state of a month means, in words. A tool and a screen say the same.
export const MEANING: Record<string, string> = {
  not_started: "Nobody has started this month. The owner can start it with start_close",
  starting: "It has just started", matching: "Payments are being matched",
  waiting_owner: "It waits for the owner's answers. See list_open_questions",
  waiting_review: "It waits for the accountant to check and sign",
  posting: "It is signed and being booked", closed: "It is closed and signed",
  sent_back: "The accountant sent it back. The owner can start it again", expired: "Nobody signed in time. The owner can start it again",
  stopped: "It was stopped", needs_person: "A person must look at it", failed: "It failed. The owner can start it again",
};
