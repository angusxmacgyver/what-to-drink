import { useEffect, useMemo, useRef, useState } from "react";
import type { Bottle, Catalog } from "./types";
import { useUndoableFilters } from "./lib/useUndoableFilters";
import seeded from "../data/bottles.json";
import { Library } from "./components/Library";
import { Graveyard } from "./components/Graveyard";
import { Analytics } from "./components/Analytics";
import { Flavor } from "./components/Flavor";
import { ImportPanel } from "./components/ImportPanel";
import { MergeImportPanel } from "./components/MergeImportPanel";
import { OwnerForm } from "./components/OwnerForm";
import { OwnerLock } from "./components/OwnerLock";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { BackToTop } from "./components/BackToTop";
import { editedFields, revive, takeDram } from "./lib/cellar";
import { applyMerge } from "./lib/merge";
import { consumeFancyReturn } from "./lib/fancy";
import { localDay } from "./lib/localDay";
import { uniqueTags } from "./lib/library";
import {
  addBottles,
  downloadCatalog,
  fetchRemoteCatalog,
  isOwner,
  killBottle,
  loadStoredCatalog,
  loadTheme,
  readCatalog,
  replaceCatalog,
  reviveBottle,
  saveBottle,
  saveChanges,
  saveCatalog,
  saveDram,
  saveTheme,
  setOwner,
  unlockOwner,
  upsertBottle,
  type Saved,
  type Theme,
} from "./lib/store";

type View = "library" | "graveyard" | "analytics" | "flavor" | "owner";

const seed = readCatalog(seeded);

const DEVICE_ONLY = "Saved on this device only. The cellar server did not accept the change.";

const bottleName = (bottle: Bottle) => [bottle.distillery, bottle.bottling].filter(Boolean).join(" ") || "this bottle";

export default function App() {
  const [view, setView] = useState<View>("library");
  const [catalog, setCatalog] = useState<Catalog>(seed);
  /** For an answer that comes later: the shared cellar may arrive while a dialog is open. */
  const latestCatalog = useRef(catalog);
  latestCatalog.current = catalog;
  /** What the shared cellar doesn't have yet, so a load can't go over it: each bottle's changed details, and how many other changes. */
  const unsaved = useRef({ bottles: new Map<string, Partial<Bottle>>(), others: 0 });
  /** Goes up with each change made here, so a load knows when one was made while it was on its way. */
  const changeCount = useRef(0);
  const libraryVisit = useUndoableFilters();
  const [favorLastThird, setFavorLastThird] = useState(false);
  const [libraryPick, setLibraryPick] = useState<Bottle | null>(null);
  const [landedId, setLandedId] = useState<string | null>(null);
  const [owner, setOwnerState] = useState(false);
  const [editing, setEditing] = useState<Bottle | null | "new">(null);
  const [notice, setNotice] = useState("");
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [pending, setPending] = useState<{
    message: string;
    confirmLabel: string;
    destroys: boolean;
    offersKillShot?: boolean;
    resolve: (ok: boolean, killShot: boolean) => void;
  } | null>(null);

  /** Asks first. The answer button is red unless the caller says nothing is removed or overwritten. */
  const ask = (message: string, confirmLabel: string, destroys = true) =>
    new Promise<boolean>((resolve) => {
      setPending({ message, confirmLabel, destroys, resolve });
    });

  const settle = (ok: boolean, killShot = false) => {
    pending?.resolve(ok, killShot);
    setPending(null);
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    const takeFancyReturn = () => {
      const trip = consumeFancyReturn();
      if (!trip) return;
      libraryVisit.setFilters(trip.visit.filters);
      setFavorLastThird(trip.visit.favorLastThird);
      setLandedId(trip.bottleId);
      setView("library");
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) takeFancyReturn();
    };
    takeFancyReturn();
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  useEffect(() => {
    setOwnerState(isOwner());
    const local = loadStoredCatalog();
    if (local?.bottles?.length) setCatalog(local);
    void loadShared();
  }, []);

  /** An answer from before a change made here would undo it, so it is dropped. `persist` and `persistBottle` load again once nothing is unsaved. */
  const loadShared = async () => {
    if (unsaved.current.bottles.size > 0 || unsaved.current.others > 0) return;
    const before = changeCount.current;
    const remote = await fetchRemoteCatalog();
    if (!remote || changeCount.current !== before) return;
    setCatalog(remote);
    saveCatalog(remote);
  };

  const show = (next: Catalog) => {
    changeCount.current += 1;
    setCatalog(next);
    saveCatalog(next);
  };

  const persist = async (next: Catalog, write: Promise<boolean>) => {
    const pending = unsaved.current;
    pending.others += 1;
    show(next);
    if (!(await write)) {
      setNotice(DEVICE_ONLY);
      return;
    }
    pending.others -= 1;
    void loadShared();
  };

  /** Saves one bottle's changes, with its earlier ones not known to be saved. `bottle` is the bottle with them made. */
  const persistBottle = async (
    next: Catalog,
    bottle: Bottle,
    changes: Partial<Bottle>,
    send: (bottle: Bottle, changes: Partial<Bottle>) => Promise<Saved> = saveChanges,
  ) => {
    const { bottles } = unsaved.current;
    const sending = { ...bottles.get(bottle.id), ...changes };
    bottles.set(bottle.id, sending);
    show(next);
    const saved = await send(bottle, sending);
    if (!saved) {
      setNotice(DEVICE_ONLY);
      return;
    }
    // A later save of this bottle carries these changes too, so its answer settles them.
    if (bottles.get(bottle.id) === sending) {
      if (saved === "finished") setNotice(`${bottleName(bottle)} is in the Graveyard, so nothing was saved.`);
      bottles.delete(bottle.id);
    }
    void loadShared();
  };

  /** A bottle finished here or on another device stays as it was finished, so a save on it is dropped. */
  const refusedAsFinished = (id: string, action: string) => {
    const finished = latestCatalog.current.graveyard.find((b) => b.id === id);
    if (finished) setNotice(`${bottleName(finished)} is in the Graveyard, so the ${action} was not saved.`);
    return Boolean(finished);
  };

  /** Asks first. The shared cellar may have moved the bottle already: then its copy is kept and the owner is told. */
  const reviveFromGraveyard = (id: string) => {
    const bottle = catalog.graveyard.find((b) => b.id === id);
    if (!bottle) return;
    void ask(`Revive ${bottleName(bottle)}? It goes back to The Library as Open, with its drams.`, "Revive", false).then(
      async (ok) => {
        if (!ok) return;
        const next = revive(latestCatalog.current, id, new Date().toISOString());
        if (!next) {
          setNotice(`${bottleName(bottle)} is not in the Graveyard, so nothing was saved.`);
          return;
        }
        const pending = unsaved.current;
        pending.others += 1;
        show(next);
        const status = await reviveBottle(id);
        pending.others -= 1;
        if (status === 409 || status === 404) setNotice(`${bottleName(bottle)} is not in the Graveyard, so nothing was saved.`);
        else if (status < 200 || status >= 300) setNotice(DEVICE_ONLY);
        void loadShared();
      },
    );
  };

  const lockOwner = () => {
    setOwner(false);
    setOwnerState(false);
    setEditing(null);
    if (view === "owner") setView("library");
  };

  const caskTags = useMemo(
    () =>
      uniqueTags(
        [...catalog.bottles, ...catalog.graveyard].flatMap((b) => [...b.primaryCask, ...b.secondaryCask]),
      ).sort((a, b) => a.localeCompare(b)),
    [catalog],
  );

  const importedLabel = useMemo(() => {
    if (!catalog.importedAt) return "Not imported yet";
    return `Imported ${new Date(catalog.importedAt).toLocaleString()}`;
  }, [catalog.importedAt]);

  return (
    <div className="app">
      <header className="top">
        <button type="button" className="brand" onClick={() => setView("library")}>
          What To Drink
        </button>
        <div className="top-right">
          <nav>
            <button type="button" className={view === "library" ? "on" : ""} onClick={() => setView("library")}>
              The Library
            </button>
            <button
              type="button"
              className={view === "graveyard" ? "on" : ""}
              onClick={() => setView("graveyard")}
            >
              Graveyard
            </button>
            <button
              type="button"
              className={view === "analytics" ? "on" : ""}
              onClick={() => setView("analytics")}
            >
              Analytics
            </button>
            <button type="button" className={view === "flavor" ? "on" : ""} onClick={() => setView("flavor")}>
              Flavor
            </button>
          </nav>
          <OwnerLock
            owner={owner}
            onUnlock={async (pin) => {
              const ok = await unlockOwner(pin);
              if (ok) setOwnerState(true);
              return ok;
            }}
            onLock={lockOwner}
            onManage={() => setView("owner")}
          />
          <button
            type="button"
            className="icon-button"
            onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {theme === "dark" ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {notice ? <p className="notice">{notice}</p> : null}

      {view === "library" ? (
        <Library
          bottles={catalog.bottles}
          graveyard={catalog.graveyard}
          recentlyPoured={catalog.recentlyPoured}
          wheel={catalog.wheel}
          filters={libraryVisit.filters}
          onFilters={libraryVisit.change}
          onUndo={libraryVisit.undo}
          canUndo={libraryVisit.canUndo}
          favorLastThird={favorLastThird}
          onFavorLastThird={setFavorLastThird}
          pick={libraryPick}
          onPick={setLibraryPick}
          landedId={landedId}
          onLanded={() => setLandedId(null)}
          owner={owner}
          onEdit={(b) => {
            setEditing(b);
            setView("owner");
          }}
          onKill={(id) => {
            const bottle = catalog.bottles.find((b) => b.id === id);
            if (!bottle) return;
            void ask(`Kill ${bottleName(bottle)}? It moves to the Graveyard.`, "Kill").then((ok) => {
              if (!ok || refusedAsFinished(id, "Kill")) return;
              const next = killBottle(latestCatalog.current, id);
              const killed = next.graveyard.find((b) => b.id === id);
              if (killed) void persistBottle(next, killed, { status: "Killed", dateEmptied: killed.dateEmptied });
            });
          }}
          onOpen={(id) => {
            const bottle = catalog.bottles.find((b) => b.id === id);
            if (!bottle) return;
            const changes = { status: "Open" as const };
            const opened = { ...bottle, ...changes };
            void persistBottle(upsertBottle(catalog, opened), opened, changes);
          }}
          onPour={(id) => {
            const bottle = catalog.bottles.find((b) => b.id === id);
            if (!bottle) return;
            const where = bottle.location || "not tagged yet";
            setPending({
              message: `Pour a dram from ${bottleName(bottle)}? Bottle is at: ${where}.`,
              confirmLabel: "Pour This Dram",
              destroys: false,
              offersKillShot: true,
              resolve: (ok, killShot) => {
                if (!ok) return;
                const now = new Date();
                const at = now.toISOString();
                const finishedOn = killShot ? localDay(now) : undefined;
                const next = takeDram(latestCatalog.current, id, at, finishedOn);
                if (next) void persist(next, saveDram(id, at, finishedOn));
              },
            });
          }}
        />
      ) : null}

      {view === "graveyard" ? (
        <Graveyard
          bottles={catalog.graveyard}
          wheel={catalog.wheel}
          recentlyPoured={catalog.recentlyPoured}
          owner={owner}
          onRevive={reviveFromGraveyard}
        />
      ) : null}

      {view === "analytics" ? <Analytics catalog={catalog} /> : null}

      {view === "flavor" ? <Flavor catalog={catalog} /> : null}

      {view === "owner" && owner ? (
        <section className="panel">
          <header className="panel-head">
            <div>
              <p className="eyebrow">Owner</p>
              <h1>Bottle Management</h1>
            </div>
            <button type="button" className="textish" onClick={lockOwner}>
              Lock
            </button>
          </header>
          <p className="meta">
            {catalog.bottles.length} bottles · {importedLabel}
          </p>
          <ImportPanel
            onCatalog={(next, filename, carriesDramHistory) => {
              const clearing =
                "Dram counts are cleared unless the file itself contains the drams, last third, kill shots, and Recently poured lines.";
              const confirmed = carriesDramHistory
                ? ask(`Replace the whole cellar from ${filename}?`, "Replace")
                : ask(`Replace the whole cellar from ${filename}? ${clearing} This one doesn't.`, "Continue").then(
                    (ok) => ok && ask(`Are you sure? ${clearing}`, "Clear dram counts and replace"),
                  );
              void confirmed.then((ok) => {
                if (!ok) return;
                const previous = latestCatalog.current;
                saveCatalog(previous);
                localStorage.setItem("what-to-drink-catalog-backup", JSON.stringify(previous));
                // Nothing made before the replace is left to save.
                unsaved.current = { bottles: new Map(), others: 0 };
                void persist(next, replaceCatalog(next));
                downloadCatalog(next);
                setNotice(`Replaced cellar from ${filename}. Backup kept in the browser; JSON downloaded.`);
                setView("library");
              });
            }}
          />
          <MergeImportPanel
            catalog={catalog}
            onConfirm={(bottles, wheel) => {
              const count = bottles.length;
              return ask(
                `Add ${count} bottle${count === 1 ? "" : "s"}? Existing bottles stay as they are.${
                  wheel ? " The Flavor Wheel is replaced with the workbook's Wheel Glossary." : ""
                }`,
                "Add",
                Boolean(wheel),
              ).then((ok) => {
                if (!ok) return false;
                void persist(applyMerge(latestCatalog.current, bottles, wheel), addBottles(bottles, wheel));
                setNotice(`Added ${count} bottle${count === 1 ? "" : "s"} from the workbook.`);
                return true;
              });
            }}
          />
          <div className="owner-actions">
            <button type="button" className="bordered" onClick={() => setEditing("new")}>
              Add bottle
            </button>
            <button type="button" className="bordered" onClick={() => downloadCatalog(catalog)}>
              Download bottles.json
            </button>
          </div>
          {editing ? (
            <OwnerForm
              key={editing === "new" ? "new" : editing.id}
              initial={editing === "new" ? undefined : editing}
              wheel={catalog.wheel}
              caskTags={caskTags}
              onSave={(bottle) => {
                const save = () => {
                  setEditing(null);
                  if (refusedAsFinished(bottle.id, "edit")) return;
                  const cellar = latestCatalog.current;
                  const now = cellar.bottles.find((b) => b.id === bottle.id);
                  if (now && editing !== "new") {
                    const changes = editedFields(editing, bottle);
                    const edited = { ...now, ...changes };
                    void persistBottle(upsertBottle(cellar, edited), edited, changes);
                  } else {
                    void persistBottle(upsertBottle(cellar, bottle), bottle, {}, saveBottle);
                  }
                  setView("library");
                  setNotice("Saved to The Library.");
                };
                if (editing === "new") {
                  save();
                  return;
                }
                void ask(`Save your changes to ${bottleName(editing)}?`, "Save changes").then((ok) => {
                  if (ok) save();
                });
              }}
              onCancel={() => setEditing(null)}
            />
          ) : null}
        </section>
      ) : null}
      {pending ? (
        <ConfirmDialog
          message={pending.message}
          confirmLabel={pending.confirmLabel}
          destroys={pending.destroys}
          offersKillShot={pending.offersKillShot}
          onConfirm={(killShot) => settle(true, killShot)}
          onCancel={() => settle(false)}
        />
      ) : null}
      <BackToTop />
    </div>
  );
}
