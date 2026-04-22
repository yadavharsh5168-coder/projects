import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/dashboard")({ component: DashboardPage });

type Log = { id: string; processed_url: string | null; status: string; created_at: string };
type Sub = { plan: string; status: string };

function DashboardPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState<Log[]>([]);
  const [sub, setSub] = useState<Sub | null>(null);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: l }, { data: s }] = await Promise.all([
        supabase.from("usage_logs").select("id, processed_url, status, created_at").order("created_at", { ascending: false }).limit(24),
        supabase.from("subscriptions").select("plan, status").eq("user_id", user.id).maybeSingle(),
      ]);
      setLogs(l ?? []);
      setSub(s ?? { plan: "free", status: "active" });
      setFetching(false);
    })();
  }, [user]);

  if (loading || !user) return <PageShell><div className="py-20 text-center text-muted-foreground">Loading…</div></PageShell>;

  const used = logs.length;
  const planLimit = sub?.plan === "pro" ? 500 : sub?.plan === "studio" ? Infinity : 5;

  return (
    <PageShell>
      <section className="py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">
              Hi, <span className="text-gradient-brand">{user.email?.split("@")[0]}</span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">Here's what's been happening on your account.</p>
          </div>
          <Link
            to="/upload"
            className="rounded-2xl bg-gradient-brand px-5 py-3 text-sm font-semibold text-white shadow-soft hover:shadow-glow transition"
          >
            New cut
          </Link>
        </div>

        {/* Stats */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat label="Plan" value={sub?.plan?.toUpperCase() ?? "FREE"} highlight />
          <Stat label="Images this month" value={String(used)} />
          <Stat label="Remaining" value={planLimit === Infinity ? "∞" : String(Math.max(0, planLimit - used))} />
        </div>

        {/* History */}
        <h2 className="mt-12 font-display text-xl font-semibold">Recent images</h2>
        <div className="mt-4">
          {fetching ? (
            <p className="text-sm text-muted-foreground">Loading history…</p>
          ) : logs.length === 0 ? (
            <div className="glass rounded-3xl p-10 text-center">
              <p className="text-sm text-muted-foreground">No images yet. Try removing your first background!</p>
              <Link to="/upload" className="mt-5 inline-flex rounded-2xl bg-gradient-brand px-5 py-3 text-sm font-semibold text-white shadow-soft hover:shadow-glow">
                Upload an image
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {logs.map((log) => (
                <a
                  key={log.id}
                  href={log.processed_url ?? "#"}
                  target="_blank" rel="noreferrer"
                  className="group relative aspect-square overflow-hidden rounded-2xl border border-border checker-bg shadow-soft"
                >
                  {log.processed_url ? (
                    <img src={log.processed_url} alt="Result" className="h-full w-full object-contain transition group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No preview</div>
                  )}
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </PageShell>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-3xl p-6 ${highlight ? "bg-gradient-brand text-white shadow-glow" : "glass"}`}>
      <p className={`text-xs font-medium uppercase tracking-wider ${highlight ? "text-white/80" : "text-muted-foreground"}`}>{label}</p>
      <p className="mt-2 font-display text-3xl font-bold">{value}</p>
    </div>
  );
}
