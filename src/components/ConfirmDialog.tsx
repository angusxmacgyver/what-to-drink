import { useEffect, useRef } from "react";

type Props = {
  message: string;
  confirmLabel: string;
  /** Whether confirming removes or overwrites something the cellar holds. Those are red; the rest are green. */
  destroys: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({ message, confirmLabel, destroys, onConfirm, onCancel }: Props) {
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
        <div className="owner-actions">
          <button type="button" className={destroys ? "danger" : "roll"} onClick={onConfirm}>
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
