"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { parseRecentSelections, rememberSelection } from "../lib/recentSelections";

const CHANGE_EVENT = "job-search-recent-selections-changed";

export function useRecentSelections(storageKey?: string) {
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (!storageKey) return;

    const load = () => {
      try {
        setRecent(parseRecentSelections(localStorage.getItem(storageKey)));
      } catch {
        toast.error("Recent selections could not be loaded in this browser.");
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) load();
    };
    // Restore browser preferences only after hydration.
    load();
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, load);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, load);
    };
  }, [storageKey]);

  const remember = (value: string) => {
    if (!storageKey || !value) return;
    const next = rememberSelection(recent, value);
    setRecent(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      toast.error("Recent selections could not be saved in this browser.");
    }
  };

  return { recent, remember };
}
