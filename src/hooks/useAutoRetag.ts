import { useCallback, useEffect, useRef, useState } from "react";
import { geminiStatus } from "../lib/api";
import { canAnalyse, retagPatch } from "../lib/capture";
import { useLibrary } from "../contexts/library";
import type { StashItem } from "../lib/types";

const KEY = "stashsense-auto-retag";
/** Items handled per library visit, so a big backlog never burns the quota in one go. */
const MAX_PER_VISIT = 10;

export const readAutoRetag = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

const writeAutoRetag = (on: boolean) => {
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* storage unavailable: the toggle still works for this session */
  }
};

/** Anything Gemini can read and has not tagged yet. */
export const isRetaggable = (i: StashItem): boolean =>
  i.ai_status !== "tagged" &&
  ((i.platform === "youtube" && !!i.url) || (i.kind === "image" && !!i.image_url) || canAnalyse(i));

export type AutoRetagState =
  | { phase: "off" }
  | { phase: "idle" }
  | { phase: "running"; done: number; total: number }
  | { phase: "done"; done: number; remaining: number }
  | { phase: "stopped"; reason: string; done: number };

/**
 * Optional background retagging. When the toggle is on, opening the library
 * quietly tags a few untagged items with Gemini, one at a time. It never touches
 * the user's own tags or notes, and stops on a missing key or a rate limit.
 */
export const useAutoRetag = () => {
  const { items, loading, patchItem } = useLibrary();
  const [enabled, setEnabledState] = useState<boolean>(readAutoRetag);
  const [state, setState] = useState<AutoRetagState>(() => (readAutoRetag() ? { phase: "idle" } : { phase: "off" }));
  const ranRef = useRef(false);
  const cancelRef = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const run = useCallback(async () => {
    const queue = itemsRef.current.filter(isRetaggable).slice(0, MAX_PER_VISIT);
    const totalWaiting = itemsRef.current.filter(isRetaggable).length;
    if (queue.length === 0) {
      setState({ phase: "idle" });
      return;
    }
    const status = await geminiStatus();
    if (cancelRef.current) return;
    if (!status.configured) {
      setState({ phase: "stopped", reason: "Gemini is not set up yet", done: 0 });
      return;
    }
    let done = 0;
    setState({ phase: "running", done, total: queue.length });
    for (const item of queue) {
      if (cancelRef.current) return;
      try {
        const { patch, reason, notConfigured } = await retagPatch(item);
        if (notConfigured) {
          setState({ phase: "stopped", reason: "Gemini is not set up yet", done });
          return;
        }
        if (!patch) {
          if (/rate limit|quota/i.test(reason ?? "")) {
            setState({ phase: "stopped", reason: "Gemini rate limit reached; will try again next visit", done });
            return;
          }
          // unreadable item (too little text, private video...): mark nothing, keep going
        } else {
          await patchItem(item.id, patch);
          done++;
        }
      } catch {
        /* one failed item should not stop the rest */
      }
      if (cancelRef.current) return;
      setState({ phase: "running", done, total: queue.length });
    }
    setState({ phase: "done", done, remaining: Math.max(0, totalWaiting - done) });
  }, [patchItem]);

  // Run once per mount, after the library has loaded.
  useEffect(() => {
    if (!enabled || loading || ranRef.current) return;
    ranRef.current = true;
    cancelRef.current = false;
    void run();
  }, [enabled, loading, run]);

  // stop quietly when the user leaves the library
  useEffect(
    () => () => {
      cancelRef.current = true;
    },
    []
  );

  const setEnabled = useCallback(
    (on: boolean) => {
      writeAutoRetag(on);
      setEnabledState(on);
      if (!on) {
        cancelRef.current = true;
        ranRef.current = false;
        setState({ phase: "off" });
      } else {
        cancelRef.current = false;
        ranRef.current = false; // lets the effect start a run now
        setState({ phase: "idle" });
      }
    },
    []
  );

  const waiting = items.filter(isRetaggable).length;

  return { enabled, setEnabled, state, waiting };
};
