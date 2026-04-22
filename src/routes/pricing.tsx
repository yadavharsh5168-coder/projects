import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";

export const Route = createFileRoute("/pricing")({ component: PricingPage });

const tiers = [
  {
    name: "Starter",
    price: "Free",
    desc: "Perfect for trying out TrashCut AI.",
    features: ["5 images / month", "Standard resolution", "JPG / PNG / WEBP"],
    cta: "Start free",
    href: "/signup",
    highlight: false,
  },
  {
    name: "Pro",
    price: "₹499",
    period: "/month",
    desc: "For creators who need more firepower.",
    features: ["500 images / month", "High resolution output", "Priority processing", "Bulk uploads"],
    cta: "Upgrade to Pro",
    href: "/signup",
    highlight: true,
  },
  {
    name: "Studio",
    price: "₹1,999",
    period: "/month",
    desc: "Teams and agencies producing at scale.",
    features: ["Unlimited images", "API access", "Team seats", "Dedicated support"],
    cta: "Contact sales",
    href: "/signup",
    highlight: false,
  },
];

function PricingPage() {
  return (
    <PageShell>
      <section className="py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-display text-4xl font-bold sm:text-5xl">
            Simple, <span className="text-gradient-brand">scalable</span> pricing
          </h1>
          <p className="mt-3 text-muted-foreground">
            Start free. Upgrade when you're ready. Cancel anytime.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {tiers.map((t) => (
            <div
              key={t.name}
              className={`relative rounded-3xl p-8 transition ${
                t.highlight
                  ? "bg-gradient-brand text-white shadow-glow"
                  : "glass hover:shadow-soft"
              }`}
            >
              {t.highlight && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[oklch(0.62_0.21_290)]">
                  Most popular
                </span>
              )}
              <h3 className="font-display text-xl font-bold">{t.name}</h3>
              <p className={`mt-1 text-sm ${t.highlight ? "text-white/80" : "text-muted-foreground"}`}>
                {t.desc}
              </p>
              <div className="mt-6 flex items-baseline gap-1">
                <span className="font-display text-4xl font-bold">{t.price}</span>
                {t.period && <span className={t.highlight ? "text-white/80" : "text-muted-foreground"}>{t.period}</span>}
              </div>
              <ul className="mt-6 space-y-3 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full ${t.highlight ? "bg-white/20" : "bg-gradient-brand"} text-white text-xs`}>✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                to={t.href}
                className={`mt-8 inline-flex w-full items-center justify-center rounded-2xl px-6 py-3 text-sm font-semibold transition ${
                  t.highlight
                    ? "bg-white text-[oklch(0.24_0.09_285)] hover:bg-white/90"
                    : "bg-gradient-brand text-white shadow-soft hover:shadow-glow"
                }`}
              >
                {t.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
