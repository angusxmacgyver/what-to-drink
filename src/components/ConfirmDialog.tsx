import { useEffect, useRef, useState } from "react";

type Props = {
  message: string;
  confirmLabel: string;
  /** Whether confirming removes or overwrites something the cellar holds. Those are red; the rest are green. */
  destroys: boolean;
  /** Offers a Kill shot checkbox, off when the dialog opens. Checked, confirming also removes the bottle, so it is red. */
  offersKillShot?: boolean;
  onConfirm: (killShot: boolean) => void;
  onCancel: () => void;
};

export function ConfirmDialog({ message, confirmLabel, destroys, offersKillShot = false, onConfirm, onCancel }: Props) {
  const [killShot, setKillShot] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancelRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="confirm-scrim" onClick={onCancel}>
      <div
        className="confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-message"
        onClick={(event) => event.stopPropagation()}
      >
        <p id="confirm-message">{message}</p>
        {offersKillShot ? (
          <label className="inline">
            <input type="checkbox" checked={killShot} onChange={(event) => setKillShot(event.target.checked)} />
            Kill shot
          </label>
        ) : null}
        <div className="owner-actions">
          <button type="button" className={destroys || killShot ? "danger" : "roll"} onClick={() => onConfirm(killShot)}>
            {confirmLabel}
          </button>
          <button type="button" className="bordered" ref={cancelRef} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
