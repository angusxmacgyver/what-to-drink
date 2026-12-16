import { useSyncExternalStore } from "react";

/**
 * One check decides "phone": a narrow screen, or a short touch screen, so a phone held sideways
 * still counts. It is decided by size, never by the device.
 */
export const PHONE_QUERY = "(max-width: 640px), (max-height: 500px) and (pointer: coarse)";

const list = () => (typeof window === "undefined" ? undefined : window.matchMedia?.(PHONE_QUERY));

function subscribe(onChange: () => void) {
  const media = list();
  media?.addEventListener?.("change", onChange);
  return () => media?.removeEventListener?.("change", onChange);
}

/** Read before the first paint and again whenever the screen crosses the line. */
export function usePhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => list()?.matches === true,
    () => false,
  );
}
