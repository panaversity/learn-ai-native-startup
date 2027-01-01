// Why: anyone can write to a shop by paying it one cent with a message. Those words reach people in our voice,
// so a link in them mustn't be one tap away. We change it so that it can still be read, and no longer opened.
const LINK = /https?:\/\/[^\s"'<>]+|(?:[\p{L}\d](?:[\p{L}\d-]{0,62})\.){1,8}\p{L}{2,24}(?![\p{L}\d])/giu;
/** The only pages of ours that a message may lead to. */
const OURS = /^\/((approve|receipt)\/[\w-]+\.[\w-]+|invitation\/[\w-]+)?$/;

export function withoutLinks(text: string, baseUrl?: string): string {
  return text.replace(LINK, (found) => {
    if (baseUrl && URL.canParse(found)) {
      const [url, base] = [new URL(found), new URL(baseUrl)];
      if (url.origin === base.origin && OURS.test(url.pathname) && !url.search && !url.username) return found;
    }
    return found.replace(/^https?:\/\//i, "").replaceAll(".", "[.]");
  });
}
