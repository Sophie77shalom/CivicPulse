const TOKEN_KEY = "civicpulse.verifierToken.v1";

/** One stable local token per browser, used to rate-limit corroboration votes. */
export function getVerifierToken(): string {
  try {
    const existing = window.localStorage.getItem(TOKEN_KEY);
    if (existing) return existing;
    const token = `neighbor-${crypto.randomUUID()}`;
    window.localStorage.setItem(TOKEN_KEY, token);
    return token;
  } catch {
    return `neighbor-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}
