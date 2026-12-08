"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/fetcher";

interface UseApiOptions {
  /** Interval polling (ms). Polling berhenti sementara saat tab tidak aktif. */
  refreshInterval?: number;
  enabled?: boolean;
}

/** Hook data-fetching ringan dengan loading/error state & polling. */
export function useApi<T>(url: string | null, options: UseApiOptions = {}) {
  const { refreshInterval, enabled = true } = options;
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!!url && enabled);
  const [isValidating, setIsValidating] = useState(false);
  const urlRef = useRef(url);
  urlRef.current = url;

  const load = useCallback(
    async (silent = false) => {
      const target = urlRef.current;
      if (!target) return;
      if (!silent) setIsLoading(true);
      setIsValidating(true);
      try {
        const res = await apiFetch<T>(target);
        if (urlRef.current === target) {
          setData(res);
          setError(null);
        }
      } catch (e) {
        if (urlRef.current === target) setError(e instanceof Error ? e.message : "Gagal memuat data");
      } finally {
        if (urlRef.current === target) {
          setIsLoading(false);
          setIsValidating(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!url || !enabled) return;
    void load(data !== undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, enabled, load]);

  useEffect(() => {
    if (!url || !enabled || !refreshInterval) return;
    const tick = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    const id = window.setInterval(tick, refreshInterval);
    const onVisible = () => document.visibilityState === "visible" && void load(true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, enabled, refreshInterval, load]);

  return { data, error, isLoading, isValidating, refresh: () => load(true), reload: () => load(false), setData };
}

/** Debounce nilai (untuk input pencarian). */
export function useDebounced<T>(value: T, delay = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}
