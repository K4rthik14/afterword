import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { Journal, journalSchema, storageKey } from "@/lib/journal";

export function Backup({
  journal,
  canImport,
  save,
}: {
  journal: Journal;
  canImport: boolean;
  save: (data: Journal) => void;
}) {
  const [error, setError] = useState("");
  function download() {
    const href = URL.createObjectURL(
      new Blob([JSON.stringify(journal, null, 2)], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.download =
      "afterword-" + new Date().toISOString().slice(0, 10) + ".json";
    link.href = href;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  function importData(raw: string | null) {
    if (!raw) {
      setError("No local journal found on this device.");
      return;
    }
    try {
      const data = journalSchema.parse(JSON.parse(raw));
      if (
        confirm(
          `Import ${data.books.length} books, including their transcripts, notes, reviews and settings, into this account? This will replace the starter shelf. The original copy stays on this device.`,
        )
      )
        save(data);
    } catch {
      setError(
        "That journal could not be read. Select a valid Afterword backup.",
      );
    }
  }
  return (
    <div className="mt-5 border-t border-[var(--line)] pt-4">
      <button className="link" onClick={download}>
        <Download />
        Download journal
      </button>
      {canImport && (
        <details>
          <summary>Import a previous journal</summary>
          <p>
            Available until your first account save. Only import your own
            journal.
          </p>
          <button
            className="link my-3"
            onClick={() => {
              try {
                importData(localStorage.getItem(storageKey));
              } catch {
                setError("Browser storage is unavailable.");
              }
            }}
          >
            <Upload />
            Import from this browser
          </button>
          <label>
            Or select a downloaded backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > 5000000) {
                  setError("Backup is too large.");
                  return;
                }
                try {
                  importData(await file.text());
                } catch {
                  setError("Could not open the backup file.");
                }
              }}
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </details>
      )}
    </div>
  );
}
