import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-60"
        style={{
          background:
            "radial-gradient(60% 40% at 20% 0%, oklch(0.78 0.13 295 / 0.35), transparent 60%), radial-gradient(50% 35% at 90% 10%, oklch(0.82 0.13 210 / 0.25), transparent 60%)",
        }}
      />
      <Navbar />
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">{children}</main>
      <Footer />
    </div>
  );
}
