import { useRef, useState, useEffect } from "react";

export function CompareSlider({ before, after }: { before: string; after: string }) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  useEffect(() => {
    const onMove = (clientX: number) => {
      if (!dragging.current || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const p = ((clientX - rect.left) / rect.width) * 100;
      setPos(Math.max(0, Math.min(100, p)));
    };
    const mm = (e: MouseEvent) => onMove(e.clientX);
    const tm = (e: TouchEvent) => onMove(e.touches[0].clientX);
    const up = () => (dragging.current = false);
    window.addEventListener("mousemove", mm);
    window.addEventListener("touchmove", tm);
    window.addEventListener("mouseup", up);
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("touchmove", tm);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchend", up);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border shadow-soft select-none"
    >
      <img src={before} alt="Original" className="absolute inset-0 h-full w-full object-contain bg-white" draggable={false} />
      <div className="absolute inset-0 checker-bg" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        <img src={after} alt="Background removed" className="h-full w-full object-contain" draggable={false} />
      </div>
      <div
        className="absolute top-0 h-full w-1 bg-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.1)]"
        style={{ left: `${pos}%`, transform: "translateX(-50%)" }}
      >
        <button
          type="button"
          onMouseDown={() => (dragging.current = true)}
          onTouchStart={() => (dragging.current = true)}
          className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full bg-gradient-brand text-white shadow-glow"
          aria-label="Drag to compare"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
            <polyline points="9 18 15 12 9 6" transform="translate(6 0)" />
          </svg>
        </button>
      </div>
      <span className="absolute left-3 top-3 rounded-full bg-foreground/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-background">Before</span>
      <span className="absolute right-3 top-3 rounded-full bg-gradient-brand px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">After</span>
    </div>
  );
}
