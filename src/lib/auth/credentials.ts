import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Comparing hashes keeps the constant-time check independent of input length. */
export function constantTimeEqual(left: string, right: string): boolean {
  const a = digest(left);
  const b = digest(right);
  return timingSafeEqual(a, b);
}

export function verifyCredentials(
  given: { username: string; password: string },
  expected: { username: string; password: string },
): boolean {
  const usernameOk = constantTimeEqual(given.username, expected.username);
  const passwordOk = constantTimeEqual(given.password, expected.password);
  return usernameOk && passwordOk;
}
