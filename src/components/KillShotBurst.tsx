/** The drawing for a kill shot: a bottle breaking inside a crosshair. It says its own name, unless words beside it do. */
export function KillShotBurst({ hasWords = false }: { hasWords?: boolean }) {
  return (
    <svg className="kill-burst" viewBox="0 0 120 120" {...(hasWords ? { "aria-hidden": true } : { role: "img" })}>
      {hasWords ? null : <title>Kill shot</title>}
      <g className="burst-aim">
        <path d="M26 32 A44 44 0 0 1 94 32 M98 40 A44 44 0 0 1 96 83 M88 93 A44 44 0 0 1 32 93 M24 83 A44 44 0 0 1 22 40" />
        <path strokeWidth="2.4" d="M60 7 V20 M60 101 V113 M7 60 H25 M95 60 H113" />
        <path strokeWidth="2" d="M36 53 L28 49 M37 67 L28 71 M83 52 L92 48 M83 67 L92 72" />
      </g>
      <g className="burst-bottle">
        <g transform="rotate(-11 59 38)">
          <rect className="burst-cork" x="53.5" y="15" width="11" height="7" rx="1.5" strokeWidth="2" />
          <path strokeWidth="2.2" d="M52.5 22 H65.5" />
          <path d="M54 22 V34 C54 39 43 42 43 50 L49 53 L55 48 L61 54 L67 49 L74 52 C74 42 64 39 64 34 V22" />
        </g>
        <path d="M44 68 L50 72 L56 67 L62 73 L69 68 L76 71 V93 C76 96.5 73.5 99 70 99 H50 C46.5 99 44 96.5 44 93 Z" />
        <path strokeWidth="1.8" d="M56 67 L54 77 L58 84 M69 68 L66 76" />
        <path strokeWidth="1.8" opacity="0.7" d="M49 99 C53 95 67 95 71 99" />
        <path strokeWidth="1.8" d="M78 42 L83 39 L81 45 Z" />
      </g>
      <path className="burst-shards" d="M35 58 L41 55 L39 62 Z M84 59 L78 56 L80 63 Z" />
      <g className="burst-drops">
        <circle cx="31" cy="42" r="2.3" />
        <circle cx="89" cy="41" r="2.5" />
        <circle cx="87" cy="77" r="2" />
        <circle cx="33" cy="76" r="2.1" />
        <circle cx="60" cy="60" r="2.6" />
      </g>
    </svg>
  );
}

/** The burst with its words, for the Graveyard. */
export function KillShotMark() {
  return (
    <span className="kill-mark">
      <KillShotBurst hasWords />
      Kill shot
    </span>
  );
}
