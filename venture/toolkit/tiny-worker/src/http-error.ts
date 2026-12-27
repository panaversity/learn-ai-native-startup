// One safe error for a failed provider call. The provider's response body is never
// included: it can echo request headers or secrets, so only the status and a generic
// explanation leave this function. Nothing here reads the body.

export function providerHttpError(provider: string, response: Response): Error {
  return new Error(
    `${provider} model call failed (${response.status}): ${explainStatus(response.status)} ` +
      "The provider's response body is not shown because it may contain sensitive details.",
  );
}

function explainStatus(status: number): string {
  if (status === 400 || status === 422) return "the provider rejected the request as invalid.";
  if (status === 401) return "the API key was missing or rejected.";
  if (status === 402) return "the account has insufficient credits.";
  if (status === 403) return "the request was forbidden (spend limit, disabled key, or blocked access).";
  if (status === 404) return "the model or endpoint was not found.";
  if (status === 408 || status === 524) return "the request timed out.";
  if (status === 429) return "the provider rate-limited the request; retry with backoff.";
  if (status >= 500) return "the provider failed the request; retrying later may help.";
  return "the provider rejected the request.";
}
