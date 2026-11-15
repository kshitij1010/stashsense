import { useCallback, useEffect, useRef, useState } from "react";
import { ShareError, getShared, sharedVersion } from "../lib/share";
import type { SharedCollectionView } from "../lib/types";

const POLL_MS = 4000;

interface State {
  data: SharedCollectionView | null;
  loading: boolean;
  error: string | null;
  /** "forbidden" and "not-found" are final; anything else may recover on its own */
  errorCode: string | null;
  /** true for a moment after another person's change arrives */
  justUpdated: boolean;
}

/**
 * Loads one shared collection and keeps it live: every few seconds it asks the
 * server for a tiny change token and refetches the full view only when that token
 * moved, so other people's additions, comments and votes appear without a reload.
 * Polling pauses while the tab is hidden.
 */
export function useSharedCollection(collectionId: string | undefined) {
  const [state, setState] = useState<State>({
    data: null,
    loading: true,
    error: null,
    errorCode: null,
    justUpdated: false,
  });
  const versionRef = useRef<string>("");
  const aliveRef = useRef(true);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
    };
  }, []);

  const load = useCallback(
    async (silent: boolean, announce: boolean) => {
      if (!collectionId) return;
      try {
        const view = await getShared(collectionId);
        if (!aliveRef.current) return;
        versionRef.current = view.version;
        setState((s) => ({
          data: view,
          loading: false,
          error: null,
          errorCode: null,
          justUpdated: announce ? true : s.justUpdated,
        }));
        if (announce) {
          if (flashTimer.current) window.clearTimeout(flashTimer.current);
          flashTimer.current = window.setTimeout(() => {
            if (aliveRef.current) setState((s) => ({ ...s, justUpdated: false }));
          }, 2600);
        }
      } catch (e) {
        if (!aliveRef.current) return;
        const code = e instanceof ShareError ? e.code : "network";
        const message = e instanceof Error ? e.message : "Could not load this collection.";
        // A background refresh failing should not wipe a collection already on screen.
        if (silent && code !== "forbidden" && code !== "not-found") return;
        setState((s) => ({ ...s, loading: false, error: message, errorCode: code, data: code === "forbidden" || code === "not-found" ? null : s.data }));
      }
    },
    [collectionId]
  );

  useEffect(() => {
    versionRef.current = "";
    setState({ data: null, loading: true, error: null, errorCode: null, justUpdated: false });
    void load(false, false);
  }, [load]);

  useEffect(() => {
    if (!collectionId) return;
    let stopped = false;
    const tick = async () => {
      if (stopped || document.hidden || !versionRef.current) return;
      try {
        const v = await sharedVersion(collectionId);
        if (!stopped && v !== versionRef.current) await load(true, true);
      } catch (e) {
        if (e instanceof ShareError && (e.code === "forbidden" || e.code === "not-found")) {
          if (!stopped) await load(true, false);
        }
        /* transient network errors: try again next tick */
      }
    };
    const id = window.setInterval(() => void tick(), POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [collectionId, load]);

  const refresh = useCallback(() => load(true, false), [load]);

  return { ...state, refresh };
}
