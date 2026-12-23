"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  enqueueReport,
  flushQueued,
  QUEUE_KEY,
  readQueue,
  retriableStatus,
  writeQueue,
  type FlushResult,
  type QueuedPayload,
  type QueuedReport,
} from "@/lib/client/offline-queue";

export type QueueNotice = {
  tone: "info" | "success" | "error";
  text: string;
};

export function useOfflineQueue() {
  const [items, setItems] = useState<QueuedReport[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<QueueNotice | null>(null);
  const itemsRef = useRef<QueuedReport[]>([]);
  const syncingRef = useRef(false);
  const mountedRef = useRef(true);

  const update = useCallback((next: QueuedReport[]) => {
    itemsRef.current = next;
    if (mountedRef.current) setItems(next);
    try {
      writeQueue(window.localStorage, next);
    } catch {
      /* storage full or private mode; the in-memory queue still works this session */
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const loaded = readQueue(window.localStorage);
    itemsRef.current = loaded;
    setItems(loaded);
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const flush = useCallback(async (): Promise<FlushResult | null> => {
    if (syncingRef.current || itemsRef.current.length === 0) return null;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setNotice({ tone: "info", text: "Still offline — saved reports will sync when the connection returns." });
      return null;
    }

    syncingRef.current = true;
    setSyncing(true);
    setNotice(null);

    const result = await flushQueued(itemsRef.current, async (payload) => {
      try {
        const response = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10_000),
        });
        return { ok: response.ok, retriable: !response.ok && retriableStatus(response.status) };
      } catch {
        return { ok: false, retriable: true };
      }
    });

    update(result.remaining);
    syncingRef.current = false;
    if (!mountedRef.current) return result;
    setSyncing(false);

    if (result.rejected > 0) {
      setNotice({
        tone: "error",
        text: `${result.rejected} saved report${result.rejected === 1 ? "" : "s"} could not be accepted and ${result.rejected === 1 ? "was" : "were"} removed.`,
      });
    } else if (result.error) {
      setNotice({ tone: "error", text: result.error });
    } else if (result.synced > 0) {
      setNotice({
        tone: "success",
        text: `Synced ${result.synced} saved report${result.synced === 1 ? "" : "s"}. The board is up to date.`,
      });
    }

    return result;
  }, [update]);

  useEffect(() => {
    const handleOnline = () => {
      void flush();
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== QUEUE_KEY) return;
      const loaded = readQueue(window.localStorage);
      itemsRef.current = loaded;
      setItems(loaded);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("storage", handleStorage);
    void flush();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("storage", handleStorage);
    };
  }, [flush]);

  const enqueue = useCallback(
    (payload: QueuedPayload): number => {
      const next = enqueueReport(itemsRef.current, payload);
      update(next);
      setNotice({
        tone: "info",
        text: "Saved offline — will sync automatically when you're back online.",
      });
      return next.length;
    },
    [update],
  );

  const dismissNotice = useCallback(() => setNotice(null), []);

  return {
    items,
    pending: items.length,
    syncing,
    notice,
    enqueue,
    flush,
    dismissNotice,
  };
}
