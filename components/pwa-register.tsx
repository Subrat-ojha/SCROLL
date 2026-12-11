"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/base-path";

export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const timer = window.setTimeout(() => {
      navigator.serviceWorker
        .register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` })
        .catch(() => {
          /* offline support is optional */
        });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
