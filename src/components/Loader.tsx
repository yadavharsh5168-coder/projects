import { motion } from "framer-motion";

export function Loader({ label = "Removing background…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-10">
      <div className="relative h-20 w-20">
        <div className="absolute inset-0 rounded-full bg-gradient-brand opacity-40 blur-2xl animate-pulse" />
        <motion.div
          className="absolute inset-0 rounded-full border-4 border-transparent border-t-[oklch(0.62_0.21_290)] border-r-[oklch(0.66_0.19_265)]"
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1.4, ease: "linear" }}
        />
        <motion.div
          className="absolute inset-3 rounded-full border-4 border-transparent border-b-[oklch(0.82_0.13_210)]"
          animate={{ rotate: -360 }}
          transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
        />
        <motion.div
          className="absolute inset-6 rounded-full bg-gradient-brand"
          animate={{ scale: [0.8, 1.1, 0.8] }}
          transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
        />
      </div>
      <div className="flex items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-gradient-brand"
            animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ repeat: Infinity, duration: 1, delay: i * 0.15 }}
          />
        ))}
      </div>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  );
}
