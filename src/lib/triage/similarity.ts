const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "am",
  "at",
  "on",
  "in",
  "of",
  "and",
  "or",
  "to",
  "for",
  "with",
  "by",
  "from",
  "near",
  "nearby",
  "this",
  "that",
  "there",
  "here",
  "it",
  "its",
  "my",
  "our",
  "we",
  "i",
  "you",
  "they",
  "them",
  "their",
  "has",
  "have",
  "had",
  "not",
  "no",
  "so",
  "very",
  "just",
  "really",
  "some",
  "any",
  "all",
  "as",
  "please",
  "can",
  "could",
  "would",
  "get",
  "got",
  "since",
  "under",
  "over",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token))
    .map((token) => {
      if (token.length >= 4 && token.endsWith("s") && !token.endsWith("ss")) {
        return token.slice(0, -1);
      }
      return token;
    });
}

/** Jaccard similarity over normalized, stop-word-free tokens. */
export function tokenSimilarity(a: string, b: string): number {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  return shared / (setA.size + setB.size - shared);
}
