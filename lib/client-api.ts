"use client";

import { withBasePath } from "./base-path";

const DEVICE_KEY = "scroll:device";

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `scroll-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export function getDeviceId(): string {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = createId();
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(withBasePath(path), {
    headers: { "x-scroll-device": getDeviceId() },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(body.error ?? `Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  keepalive = false,
): Promise<T> {
  const response = await fetch(withBasePath(path), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-scroll-device": getDeviceId(),
    },
    body: JSON.stringify(body),
    keepalive,
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(payload.error ?? `Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}
