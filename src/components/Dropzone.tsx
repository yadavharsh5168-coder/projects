import { useCallback, useRef, useState } from "react";

const MAX_MB = 10;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export function Dropzone({ onFile }: { onFile: (file: File) => void }) {
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validate = useCallback((file: File) => {
    if (!ACCEPTED.includes(file.type)) {
      setError("Please upload a JPG, PNG, or WEBP image.");
      return false;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Max file size is ${MAX_MB}MB.`);
      return false;
    }
    setError(null);
    return true;
  }, []);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (validate(file)) onFile(file);
  };

  return (
    <div className="w-full">
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files); }}
        className={`group relative flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-10 text-center transition-all
          ${drag ? "border-primary bg-accent/60 shadow-glow" : "border-border bg-card/60 hover:border-primary/60 hover:shadow-soft"}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-brand text-white shadow-soft">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </div>
        <p className="text-lg font-semibold">Drop your image here</p>
        <p className="mt-1 text-sm text-muted-foreground">
          or <span className="text-gradient-brand font-semibold">click to browse</span> · JPG, PNG, WEBP · up to {MAX_MB}MB
        </p>
        {error && <p className="mt-4 text-sm font-medium text-destructive">{error}</p>}
      </label>
    </div>
  );
}
