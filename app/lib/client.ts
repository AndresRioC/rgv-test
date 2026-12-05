"use client";

// Browser-side helpers the pages use to call the API routes.

import { useRouter } from "next/navigation";
import { useCallback } from "react";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; status: number };

export async function callApi<T = { message: string }>(
  path: string,
  body?: Record<string, unknown>,
): Promise<ApiResult<T>> {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, status: res.status, message: data.message ?? `Request failed (${res.status}).` };
  }
  return { ok: true, data: data as T };
}

/** callApi for signed-in pages: a 401 sends the browser to the login page. */
export function useApi() {
  const router = useRouter();
  return useCallback(
    async <T = { message: string }>(path: string, body?: Record<string, unknown>) => {
      const result = await callApi<T>(path, body);
      if (!result.ok && result.status === 401) router.replace("/login");
      return result;
    },
    [router],
  );
}
