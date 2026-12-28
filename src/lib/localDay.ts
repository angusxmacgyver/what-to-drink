/** The calendar day on this device as `YYYY-MM-DD`. Stored times stay in UTC. */
export function localDay(time: Date): string {
  const month = String(time.getMonth() + 1).padStart(2, "0");
  const day = String(time.getDate()).padStart(2, "0");
  return `${time.getFullYear()}-${month}-${day}`;
}

/** A stored UTC time as this device writes it, in its own time zone, to the minute. */
export function localTime(at: string): string {
  return new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
