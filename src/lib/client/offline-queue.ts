export type QueuedPayload = {
  categoryId: string;
  zoneId: string;
  landmark: string | null;
  text: string;
  photoDataUrl: string | null;
  reporterId: string | null;
  channel?: "web" | "sms" | "whatsapp";
  language?: "en" | "sw";
};

export type QueuedReport = {
  clientId: string;
  queuedAt: string;
  payload: QueuedPayload;
};

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export const QUEUE_KEY = "civicpulse.offlineQueue.v1";
export const MAX_QUEUE = 8;

export type SendOutcome = { ok: boolean; retriable: boolean };

/** Throttled and server-errored submissions stay queued; validation failures do not. */
export function retriableStatus(status: number): boolean {
  return status >= 500 || status === 429;
}

export type FlushResult = {
  synced: number;
  rejected: number;
  remaining: QueuedReport[];
  error: string | null;
};

function newClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isQueuedReport(value: unknown): value is QueuedReport {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<QueuedReport>;
  const payload = item.payload as Partial<QueuedPayload> | undefined;
  return (
    typeof item.clientId === "string" &&
    typeof item.queuedAt === "string" &&
    Boolean(payload) &&
    typeof payload?.text === "string" &&
    typeof payload?.categoryId === "string" &&
    typeof payload?.zoneId === "string"
  );
}

export function readQueue(storage: StorageLike | null): QueuedReport[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isQueuedReport);
  } catch {
    return [];
  }
}

export function writeQueue(storage: StorageLike, items: QueuedReport[]): void {
  storage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function capQueue(items: QueuedReport[], max = MAX_QUEUE): QueuedReport[] {
  return items.length > max ? items.slice(items.length - max) : items;
}

export function enqueueReport(
  items: QueuedReport[],
  payload: QueuedPayload,
  now: Date = new Date(),
  clientId: string = newClientId(),
): QueuedReport[] {
  return capQueue([...items, { clientId, queuedAt: now.toISOString(), payload }]);
}

export function removeQueued(items: QueuedReport[], clientId: string): QueuedReport[] {
  return items.filter((item) => item.clientId !== clientId);
}

/** Sequential sync keeps duplicate detection accurate and stops early when the network drops. */
export async function flushQueued(
  items: QueuedReport[],
  send: (payload: QueuedPayload) => Promise<SendOutcome>,
): Promise<FlushResult> {
  let remaining = [...items];
  let synced = 0;
  let rejected = 0;
  let error: string | null = null;

  for (const item of items) {
    let outcome: SendOutcome;
    try {
      outcome = await send(item.payload);
    } catch {
      outcome = { ok: false, retriable: true };
    }

    if (outcome.ok) {
      synced += 1;
      remaining = removeQueued(remaining, item.clientId);
      continue;
    }
    if (outcome.retriable) {
      error = "Could not reach the server. Saved reports will retry automatically.";
      break;
    }
    rejected += 1;
    remaining = removeQueued(remaining, item.clientId);
  }

  return { synced, rejected, remaining, error };
}
