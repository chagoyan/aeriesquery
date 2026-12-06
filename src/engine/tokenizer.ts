export interface Token {
  text: string;
  start: number;
  end: number;
  quoted: boolean;
}

export interface TokenizeResult {
  tokens: Token[];
  /** Set when a quote is opened and never closed. */
  unterminatedAt?: number;
  /** Token indexes where text follows a closing quote with no space. */
  gluedAfterQuote: number[];
}

/** Curly quotes become straight quotes. Length is preserved so positions stay valid. */
export function normalizeQuotes(text: string): string {
  return text.replace(/[“”„‟″]/g, '"').replace(/[‘’‚‛′]/g, "'");
}

/**
 * Splits a query into space-separated tokens. Aeries requires a space between every
 * entry, so the tokenizer does not split on operator characters; the parser reports
 * glued tokens as "missing space". The exception is math between (( and )), where the
 * parser splits AHS.PR/AHS.EN into its pieces. Text inside straight double quotes is one token.
 */
export function tokenize(raw: string): TokenizeResult {
  const text = normalizeQuotes(raw);
  const tokens: Token[] = [];
  const gluedAfterQuote: number[] = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      const close = text.indexOf('"', i + 1);
      if (close === -1) {
        tokens.push({ text: text.slice(i), start: i, end: n, quoted: true });
        return { tokens, unterminatedAt: tokens.length - 1, gluedAfterQuote };
      }
      tokens.push({ text: text.slice(i, close + 1), start: i, end: close + 1, quoted: true });
      i = close + 1;
      if (i < n && !/\s/.test(text[i])) gluedAfterQuote.push(tokens.length - 1);
      continue;
    }
    let j = i;
    while (j < n && !/\s/.test(text[j])) j++;
    tokens.push({ text: text.slice(i, j), start: i, end: j, quoted: false });
    i = j;
  }
  return { tokens, gluedAfterQuote };
}
