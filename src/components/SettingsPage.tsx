import { useId, useRef, useState, type ChangeEvent } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { looksLikeProgressData, sanitizeState, useAcademy } from "../lib/progress";
import type { AcademyState } from "../data/types";
import { PageHeader } from "./PageHeader";

type ImportStatus = "" | "success" | "invalid-json" | "wrong-shape" | "read-error";

/** True when the current state holds anything an import would replace. */
function isNonDefault(state: AcademyState): boolean {
  return (
    state.last !== "" ||
    state.started.length > 0 ||
    state.bookmarked.length > 0 ||
    state.completed.length > 0 ||
    state.coding.length > 0 ||
    state.projects.length > 0 ||
    Object.keys(state.answers).length > 0 ||
    Object.keys(state.drafts).length > 0
  );
}

/**
 * `wx` — Settings: lesson-language and appearance preferences, plus
 * local-data export (downloads pymath-progress.json), import (P1-4 fix:
 * a file is JSON-parsed, shape-checked and validated through the
 * sanitizeState/dx() sanitizer before it replaces the saved state, with
 * a replace-confirmation dialog when current progress is non-default)
 * and clearing (confirm dialog, then reset()). Phase A: the clear-data
 * warning names manually completed marks (they are part of progress);
 * export needs no change — it serialises the whole state, so `completed`
 * is included automatically once the state carries it.
 */
export function SettingsPage() {
  const { label, state, update, reset } = useAcademy();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogId = useId();
  const importDialogRef = useRef<HTMLDialogElement>(null);
  const importDialogId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingImportRef = useRef<AcademyState | null>(null);
  const [importStatus, setImportStatus] = useState<ImportStatus>("");

  function applyImport(imported: AcademyState) {
    // The sanitized state is complete, so merging it replaces the whole
    // saved state; the provider's persist effect then writes it to
    // localStorage. No direct localStorage write happens here.
    update(imported);
    setImportStatus("success");
  }

  function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    // Reset so the same file can be picked twice in a row.
    event.currentTarget.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => setImportStatus("read-error");
    reader.onload = () => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(reader.result ?? ""));
      } catch {
        setImportStatus("invalid-json");
        return;
      }
      if (!looksLikeProgressData(parsed)) {
        setImportStatus("wrong-shape");
        return;
      }
      // Validate through the same dx() sanitizer the loader uses, before
      // anything is written.
      const sanitized = sanitizeState(parsed);
      if (isNonDefault(state)) {
        pendingImportRef.current = sanitized;
        importDialogRef.current?.showModal();
      } else {
        applyImport(sanitized);
      }
    };
    reader.readAsText(file);
  }

  function exportData() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "pymath-progress.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <PageHeader
        title={label("Settings", "ਸੈਟਿੰਗਾਂ")}
        description={label(
          "Manage language, appearance and the data saved on this browser.",
          "ਇਸ Browser ਵਿੱਚ ਸੰਭਾਲੀ ਭਾਸ਼ਾ, ਦਿੱਖ ਅਤੇ ਡਾਟਾ ਪ੍ਰਬੰਧਿਤ ਕਰੋ।",
        )}
      />
      <section className="panel lesson-section settings-fields">
        <h2>{label("Preferences", "ਪਸੰਦਾਂ")}</h2>
        <label className="field">
          {label("Lesson language", "ਪਾਠ ਦੀ ਭਾਸ਼ਾ")}
          <select
            value={state.reading}
            onChange={(event) => {
              const reading = event.target.value === "en" ? "en" : "both";
              update({ reading });
            }}
          >
            <option value="both">{label("Punjabi + English", "ਪੰਜਾਬੀ + English")}</option>
            <option value="en">{label("English only", "ਸਿਰਫ਼ English")}</option>
          </select>
        </label>
        <label className="field">
          {label("Appearance", "ਦਿੱਖ")}
          <select
            value={state.theme}
            onChange={(event) => {
              const theme = event.target.value === "dark" ? "dark" : "light";
              update({ theme });
            }}
          >
            <option value="light">{label("Light", "ਹਲਕਾ")}</option>
            <option value="dark">{label("Dark", "ਗੂੜ੍ਹਾ")}</option>
          </select>
        </label>
      </section>
      <section className="panel lesson-section">
        <h2>{label("Local data", "ਸਥਾਨਕ ਡਾਟਾ")}</h2>
        <p>
          {label(
            "Progress, bookmarks, preferences and drafts are saved in this browser. Export a copy before clearing data.",
            "ਤਰੱਕੀ, ਬੁੱਕਮਾਰਕ, ਪਸੰਦਾਂ ਅਤੇ Draft ਇਸ Browser ਵਿੱਚ ਸੰਭਾਲੇ ਜਾਂਦੇ ਹਨ। ਡਾਟਾ ਹਟਾਉਣ ਤੋਂ ਪਹਿਲਾਂ ਕਾਪੀ ਲਵੋ।",
          )}
        </p>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={exportData}>
            <Download size={16} />
            {label("Export data", "ਡਾਟਾ ਨਿਰਯਾਤ ਕਰੋ")}
          </button>
          <button
            type="button"
            className="button secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            {label("Import data", "ਡਾਟਾ ਆਯਾਤ ਕਰੋ")}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={handleImportFile}
          />
          <button
            type="button"
            className="button secondary danger"
            onClick={() => dialogRef.current?.showModal()}
          >
            <Trash2 size={16} />
            {label("Clear local data", "ਸਥਾਨਕ ਡਾਟਾ ਮਿਟਾਓ")}
          </button>
        </div>
        {importStatus !== "" && (
          <p role="status">
            {importStatus === "success" && label("Progress imported.", "ਤਰੱਕੀ ਆਯਾਤ ਹੋ ਗਈ।")}
            {importStatus === "invalid-json" &&
              label(
                "That file is not valid JSON. Choose a pymath-progress.json file.",
                "ਉਹ ਫ਼ਾਈਲ ਸਹੀ JSON ਨਹੀਂ ਹੈ। pymath-progress.json ਫ਼ਾਈਲ ਚੁਣੋ।",
              )}
            {importStatus === "wrong-shape" &&
              label(
                "That file does not look like PyMath progress data.",
                "ਉਹ ਫ਼ਾਈਲ PyMath ਤਰੱਕੀ ਦਾ ਡਾਟਾ ਨਹੀਂ ਜਾਪਦੀ।",
              )}
            {importStatus === "read-error" &&
              label("That file could not be read.", "ਉਹ ਫ਼ਾਈਲ ਪੜ੍ਹੀ ਨਹੀਂ ਗਈ।")}
          </p>
        )}
      </section>
      <dialog ref={dialogRef} className="search-dialog" aria-labelledby={dialogId}>
        <h2 id={dialogId}>{label("Clear local data?", "ਸਥਾਨਕ ਡਾਟਾ ਮਿਟਾਉਣਾ ਹੈ?")}</h2>
        <p>
          {label(
            "This removes your current progress, including manually completed marks, saved code, bookmarks and preferences from this browser.",
            // DRAFT Punjabi — owner to confirm
            "ਇਸ ਨਾਲ ਇਸ Browser ਤੋਂ ਮੌਜੂਦਾ ਤਰੱਕੀ, ਹੱਥੀਂ ਪੂਰੇ ਕੀਤੇ ਪਾਠਾਂ ਦੇ ਨਿਸ਼ਾਨ ਸਮੇਤ, ਸੰਭਾਲੇ ਕੋਡ, ਬੁੱਕਮਾਰਕ ਅਤੇ ਪਸੰਦਾਂ ਮਿਟ ਜਾਣਗੀਆਂ।",
          )}
        </p>
        <div className="button-row">
          <button
            type="button"
            autoFocus
            className="button secondary"
            onClick={() => dialogRef.current?.close()}
          >
            {label("Cancel", "ਰੱਦ ਕਰੋ")}
          </button>
          <button
            type="button"
            className="button primary"
            onClick={() => {
              reset();
              dialogRef.current?.close();
            }}
          >
            {label("Clear data", "ਡਾਟਾ ਮਿਟਾਓ")}
          </button>
        </div>
      </dialog>
      <dialog ref={importDialogRef} className="search-dialog" aria-labelledby={importDialogId}>
        <h2 id={importDialogId}>{label("Replace saved progress?", "ਸੰਭਾਲੀ ਤਰੱਕੀ ਬਦਲਣੀ ਹੈ?")}</h2>
        <p>
          {label(
            "Importing will replace the progress saved in this browser. Export a copy first if you want to keep it.",
            "ਆਯਾਤ ਕਰਨ ਨਾਲ ਇਸ Browser ਵਿੱਚ ਸੰਭਾਲੀ ਤਰੱਕੀ ਬਦਲ ਜਾਵੇਗੀ। ਜੇ ਰੱਖਣੀ ਹੈ ਤਾਂ ਪਹਿਲਾਂ ਕਾਪੀ ਲਵੋ।",
          )}
        </p>
        <div className="button-row">
          <button
            type="button"
            autoFocus
            className="button secondary"
            onClick={() => {
              pendingImportRef.current = null;
              importDialogRef.current?.close();
            }}
          >
            {label("Cancel", "ਰੱਦ ਕਰੋ")}
          </button>
          <button
            type="button"
            className="button primary"
            onClick={() => {
              const pending = pendingImportRef.current;
              pendingImportRef.current = null;
              importDialogRef.current?.close();
              if (pending) applyImport(pending);
            }}
          >
            {label("Import data", "ਡਾਟਾ ਆਯਾਤ ਕਰੋ")}
          </button>
        </div>
      </dialog>
    </>
  );
}
