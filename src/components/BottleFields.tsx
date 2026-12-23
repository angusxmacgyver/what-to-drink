import type { ReactNode } from "react";
import type { Bottle, SmwsExtras, WheelFamily } from "../types";
import { FlavorSection } from "./WheelTerms";

function Field({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="field">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function NoteCard({ label, body }: { label: string; body: string }) {
  if (!body) return null;
  return (
    <article className="note-card">
      <h3>{label}</h3>
      <p>{body}</p>
    </article>
  );
}

// Region and the casks on one line under the header. A grid card's Detail also carries the Profile,
// because the card does not show it; a list row's header already does.
function DetailLine({ bottle, showProfile }: { bottle: Bottle; showProfile: boolean }) {
  const items: [string, string][] = [
    ["Region", bottle.region],
    ["Primary cask", bottle.primaryCask.join(" · ")],
    ["Secondary cask", bottle.secondaryCask.join(" · ")],
    ...(showProfile ? [["Profile", bottle.theme] as [string, string]] : []),
  ];
  const shown = items.filter(([, value]) => value);
  if (!shown.length) return null;
  return (
    <p className="detail-line">
      {shown.map(([label, value]) => (
        <span key={label} className="detail-item">
          <span className="detail-label">{label}</span> {value}
        </span>
      ))}
    </p>
  );
}

// The Society's listing and vintage only. Its other descriptions stay stored and searchable.
function SocietyFields({ smws }: { smws: SmwsExtras | null }) {
  if (!smws || (!smws.vintage && !smws.smwsUrl)) return null;
  return (
    <section className="society">
      <h3 className="section-label">Society</h3>
      <dl className="fields">
        <Field label="Vintage" value={smws.vintage} />
        {smws.smwsUrl ? (
          <div className="field">
            <dt>SMWS</dt>
            <dd>
              <a href={smws.smwsUrl} target="_blank" rel="noreferrer">
                Society listing
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}

/**
 * The opened bottle's Detail, in order: the line and the flavor, Tasting notes, Notes, Society, then
 * whatever the caller adds after (the Bottles list, or a Graveyard's Date finished). `bottles` are all the
 * expression's bottles, whose wheel terms are shown together.
 */
export function BottleFields({
  bottle,
  bottles = [bottle],
  wheel = [],
  showProfile = false,
  onFlavorsClick,
  children,
}: {
  bottle: Bottle;
  bottles?: Bottle[];
  wheel?: WheelFamily[];
  showProfile?: boolean;
  onFlavorsClick?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="bottle-fields">
      <FlavorSection
        wheel={wheel}
        bottles={bottles}
        facts={<DetailLine bottle={bottle} showProfile={showProfile} />}
        onClick={onFlavorsClick}
      />
      <NoteCard label="Tasting notes" body={bottle.tastingNotes} />
      <NoteCard label="Notes" body={bottle.notes} />
      <SocietyFields smws={bottle.smws} />
      {children}
    </div>
  );
}

/** A Graveyard bottle's finish date, in the place a live bottle's Bottles list takes. */
export function DateFinished({ bottle }: { bottle: Bottle }) {
  if (!bottle.dateEmptied) return null;
  return (
    <dl className="fields">
      <Field label="Date finished" value={/unknown/i.test(bottle.dateEmptied) ? "Unknown" : bottle.dateEmptied} />
    </dl>
  );
}
