import { Logo } from "./Logo";
import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border/60 bg-gradient-soft">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 py-10 sm:flex-row">
        <Logo size={32} />
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} TrashCut AI. Crafted with pixels and AI.
        </p>
        <div className="flex gap-5 text-sm text-muted-foreground">
          <Link to="/pricing" className="hover:text-foreground">Pricing</Link>
          <Link to="/upload" className="hover:text-foreground">Upload</Link>
        </div>
      </div>
    </footer>
  );
}
