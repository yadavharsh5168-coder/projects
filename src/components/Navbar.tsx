import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { useAuth } from "@/hooks/useAuth";

export function Navbar() {
  const { user, signOut } = useAuth();
  return (
    <header className="sticky top-0 z-40 w-full">
      <div className="glass mx-auto mt-3 flex max-w-6xl items-center justify-between rounded-2xl px-4 py-3 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
          <Link to="/upload" className="hover:text-foreground transition">Remove BG</Link>
          <Link to="/pricing" className="hover:text-foreground transition">Pricing</Link>
          {user && <Link to="/dashboard" className="hover:text-foreground transition">Dashboard</Link>}
        </nav>
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="hidden rounded-xl px-3 py-2 text-sm font-medium text-foreground hover:bg-accent sm:inline-flex"
              >
                {user.email?.split("@")[0]}
              </Link>
              <button
                onClick={() => signOut()}
                className="rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-accent transition"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-xl px-3 py-2 text-sm font-medium hover:bg-accent sm:inline-flex"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-xl bg-gradient-brand px-4 py-2 text-sm font-semibold text-white shadow-soft transition hover:shadow-glow"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
