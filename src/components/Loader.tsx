export function Loader({ label = "Removing background…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-10">
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full bg-gradient-brand opacity-30 blur-xl animate-pulse" />
        <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[oklch(0.62_0.21_290)] border-r-[oklch(0.66_0.19_265)] animate-spin" />
        <div className="absolute inset-2 rounded-full border-4 border-transparent border-b-[oklch(0.82_0.13_210)] animate-spin [animation-direction:reverse]" />
      </div>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  );
}
