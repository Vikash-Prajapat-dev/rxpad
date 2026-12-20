"use client";

import { useEffect } from "react";

/** Makes the app installable. Browsers allow this only on https or localhost. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((error) => console.warn("Service worker not registered", error));
  }, []);
  return null;
}
