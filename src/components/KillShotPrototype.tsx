// PROTOTYPE for #45. Throwaway, never merge. Question: is the full burst clear at 24px in real rows, or does it need 32px?
// Run `npm run dev` and open /?kill=24 or /?kill=32. The kill shots are samples made on screen and are never saved.
import { useEffect, useState } from "react";
import type { Catalog } from "../types";
import "./KillShotPrototype.css";

const SIZES = ["24", "32"];

export function KillShotBurst() {
  return (
    <svg className="kill-burst" viewBox="0 0 120 120" fill="none" role="img" aria-label="Kill shot" strokeLinecap="round" strokeLinejoin="round">
      <title>Kill shot</title>
      <g stroke="var(--danger-edge)" strokeWidth="2.5">
        <path d="M26 32 A44 44 0 0 1 94 32 M98 40 A44 44 0 0 1 96 83 M88 93 A44 44 0 0 1 32 93 M24 83 A44 44 0 0 1 22 40" />
        <path strokeWidth="2.4" d="M60 7 V20 M60 101 V113 M7 60 H25 M95 60 H113" />
        <path strokeWidth="2" d="M36 53 L28 49 M37 67 L28 71 M83 52 L92 48 M83 67 L92 72" />
      </g>
      <g stroke="var(--text)" strokeWidth="2.5">
        <g transform="rotate(-11 59 38)">
          <rect x="53.5" y="15" width="11" height="7" rx="1.5" fill="var(--danger-edge)" strokeWidth="2" />
          <path strokeWidth="2.2" d="M52.5 22 H65.5" />
          <path d="M54 22 V34 C54 39 43 42 43 50 L49 53 L55 48 L61 54 L67 49 L74 52 C74 42 64 39 64 34 V22" />
        </g>
        <path d="M44 68 L50 72 L56 67 L62 73 L69 68 L76 71 V93 C76 96.5 73.5 99 70 99 H50 C46.5 99 44 96.5 44 93 Z" />
        <path strokeWidth="1.8" d="M56 67 L54 77 L58 84 M69 68 L66 76" />
        <path strokeWidth="1.8" opacity="0.7" d="M49 99 C53 95 67 95 71 99" />
        <path strokeWidth="1.8" d="M78 42 L83 39 L81 45 Z" />
      </g>
      <path fill="var(--text)" d="M35 58 L41 55 L39 62 Z M84 59 L78 56 L80 63 Z" />
      <g fill="var(--danger-edge)">
        <circle cx="31" cy="42" r="2.3" />
        <circle cx="89" cy="41" r="2.5" />
        <circle cx="87" cy="77" r="2" />
        <circle cx="33" cy="76" r="2.1" />
        <circle cx="60" cy="60" r="2.6" />
      </g>
    </svg>
  );
}

/** Every other Graveyard bottle becomes a sample kill shot, and each has a line in Recently poured. */
export function sampleKillShots(catalog: Catalog): Catalog {
  const graveyard = catalog.graveyard.map((bottle, i) => ({ ...bottle, killShot: i % 2 === 0 }));
  const long = [...catalog.bottles].sort((a, b) => b.bottling.length - a.bottling.length)[0];
  const finished = graveyard.filter((bottle) => bottle.killShot);
  const longGrave = { ...long, id: "sample-long", status: "Killed" as const, killShot: true, dateEmptied: "2026-12-20" };
  const lines = [
    ...finished.flatMap((bottle, i) => [
      { bottleId: catalog.bottles[i * 7].id, killShot: false },
      { bottleId: bottle.id, killShot: true },
    ]),
    { bottleId: longGrave.id, killShot: true },
  ];
  const newest = Date.UTC(2026, 11, 28, 3, 14);
  return {
    ...catalog,
    graveyard: [...graveyard, longGrave],
    recentlyPoured: lines.map((line, i) => ({ ...line, at: new Date(newest - i * 9_000_000).toISOString() })),
  };
}

export function KillShotSwitch() {
  const [size, setSize] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get("kill") ?? "";
    return SIZES.includes(asked) ? asked : "24";
  });
  useEffect(() => {
    document.documentElement.style.setProperty("--kill-size", `${size}px`);
    const url = new URL(window.location.href);
    url.searchParams.set("kill", size);
    window.history.replaceState(window.history.state, "", url);
  }, [size]);
  return (
    <div className="kill-switch" role="group" aria-label="Prototype: burst size">
      <span>Burst in rows</span>
      {SIZES.map((option) => (
        <button key={option} type="button" aria-pressed={option === size} onClick={() => setSize(option)}>
          {option}px
        </button>
      ))}
    </div>
  );
}
