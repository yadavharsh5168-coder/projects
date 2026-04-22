import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Footer } from "./Footer";

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-60"
        style={{
          background:
            "radial-gradient(60% 40% at 20% 0%, oklch(0.78 0.13 295 / 0.35), transparent 60%), radial-gradient(50% 35% at 90% 10%, oklch(0.82 0.13 210 / 0.25), transparent 60%)",
        }}
      />
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/60 bg-background/70 px-4 backdrop-blur-xl">
            <SidebarTrigger />
            <div className="ml-auto" />
          </header>
          <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6">{children}</main>
          <Footer />
        </div>
      </div>
    </SidebarProvider>
  );
}
