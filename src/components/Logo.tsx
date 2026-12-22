import logoSrc from "@/assets/logo.png";
import { Link } from "@tanstack/react-router";

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <Link to="/" className="flex items-center gap-2 group">
      <img
        src={logoSrc}
        alt="TrashCut AI logo"
        width={size}
        height={size}
        className="rounded-xl transition-transform group-hover:scale-105"
        style={{ width: size, height: size, objectFit: "contain" }}
      />
      <span className="font-display text-lg font-bold tracking-tight">
        Trash<span className="text-gradient-brand">Cut</span>
        <span className="ml-1 rounded-md bg-gradient-brand px-1.5 py-0.5 text-[10px] font-bold text-white align-middle">
          AI
        </span>
      </span>
    </Link>
  );
}
