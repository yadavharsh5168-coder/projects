import { useCallback, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud } from "lucide-react";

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
    <motion.div
      className="w-full"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <motion.label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files); }}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.995 }}
        animate={drag ? { scale: 1.02 } : { scale: 1 }}
        className={`group relative flex min-h-75 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed p-10 text-center transition-colors
          ${drag ? "border-primary bg-accent/60 shadow-glow" : "border-border bg-card/60 hover:border-primary/60 hover:shadow-soft"}`}
      >
        {/* Animated gradient blob backdrop */}
        <div className="pointer-events-none absolute -inset-1 -z-10 opacity-60">
          <motion.div
            className="absolute -top-10 -left-10 h-48 w-48 rounded-full bg-gradient-brand opacity-30 blur-3xl"
            animate={{ x: [0, 30, 0], y: [0, 20, 0] }}
            transition={{ repeat: Infinity, duration: 9, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute -bottom-10 -right-10 h-48 w-48 rounded-full bg-[oklch(0.82_0.13_210)] opacity-30 blur-3xl"
            animate={{ x: [0, -30, 0], y: [0, -20, 0] }}
            transition={{ repeat: Infinity, duration: 11, ease: "easeInOut" }}
          />
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
        />

        <motion.div
          className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-brand text-white shadow-soft"
          animate={drag ? { y: -6, rotate: -6 } : { y: [0, -6, 0] }}
          transition={drag ? { type: "spring", stiffness: 300 } : { repeat: Infinity, duration: 3, ease: "easeInOut" }}
        >
          <UploadCloud className="h-7 w-7" />
        </motion.div>

        <p className="text-lg font-semibold">
          {drag ? "Release to upload" : "Drop your image here"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          or <span className="text-gradient-brand font-semibold story-link">click to browse</span> · JPG, PNG, WEBP · up to {MAX_MB}MB
        </p>

        <AnimatePresence>
          {error && (
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mt-4 rounded-full bg-destructive/10 px-3 py-1 text-sm font-medium text-destructive"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.label>
    </motion.div>
  );
}

// Update the download button functionality
const handleDownload = (url: string) => {
  const link = document.createElement('a');
  link.href = url;
  link.download = 'processed-image.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Define a default value for processedUrl
const processedUrl = ""; // Define a default value for processedUrl

// Call handleDownload when the download button is clicked
<button onClick={() => handleDownload(processedUrl)}>Download</button>;
