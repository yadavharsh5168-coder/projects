import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Footer } from "./Footer";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "@tanstack/react-router";

export function PageShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  return (
    <SidebarProvider>
      {/* Animated ambient backdrop */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(60% 40% at 20% 0%, oklch(0.78 0.13 295 / 0.35), transparent 60%), radial-gradient(50% 35% at 90% 10%, oklch(0.82 0.13 210 / 0.25), transparent 60%)",
          }}
        />
        <div className="absolute -top-20 left-1/3 h-72 w-72 rounded-full bg-[oklch(0.78_0.13_295)] opacity-20 animate-blob" />
        <div className="absolute top-40 right-10 h-80 w-80 rounded-full bg-[oklch(0.82_0.13_210)] opacity-20 animate-blob" style={{ animationDelay: "-6s" }} />
      </div>

      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/60 bg-background/70 px-4 backdrop-blur-xl">
            <SidebarTrigger className="hover-scale" />
            <div className="ml-auto" />
          </header>
          <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
          <Footer />
        </div>
      </div>
    </SidebarProvider>
  );
}
