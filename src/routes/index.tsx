import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { Dropzone } from "@/components/Dropzone";
import { fileToDataUrl } from "@/services/bgRemoval";
import { imageStore } from "@/store/imageStore";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const navigate = useNavigate();

  const handleFile = async (file: File) => {
    const dataUrl = await fileToDataUrl(file);
    imageStore.set({ originalDataUrl: dataUrl, processedUrl: null });
    navigate({ to: "/result" });
  };

  return (
    <PageShell>
      {/* Hero */}
      <section className="relative pt-16 pb-10 sm:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-gradient-brand" />
            Powered by AI · 1-second background removal
          </span>
          <h1 className="mt-6 font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            Cut backgrounds.{" "}
            <span className="text-gradient-brand">Keep the magic.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            TrashCut AI removes backgrounds from any photo in seconds. Drag, drop, download a
            crisp transparent PNG. No skills required.
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Link
              to="/upload"
              className="rounded-2xl bg-gradient-brand px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:shadow-glow"
            >
              Try it free
            </Link>
            <Link
              to="/pricing"
              className="rounded-2xl border border-border bg-card/70 px-6 py-3 text-sm font-semibold hover:bg-accent transition"
            >
              See pricing
            </Link>
          </div>
        </div>

        {/* Inline uploader */}
        <div className="mx-auto mt-14 max-w-3xl">
          <Dropzone onFile={handleFile} />
        </div>
      </section>

      {/* Features */}
      <section className="py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            {
              title: "Pixel-perfect edges",
              desc: "AI trained on millions of images delivers clean cutouts—even hair and fur.",
            },
            {
              title: "Built for speed",
              desc: "Most images process in under 2 seconds. No queue, no waiting room.",
            },
            {
              title: "Privacy first",
              desc: "Your images are processed securely and never used to train models.",
            },
          ].map((f) => (
            <div key={f.title} className="glass rounded-3xl p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-brand text-white">
                ✦
              </div>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16">
        <div className="glass relative overflow-hidden rounded-3xl p-10 text-center">
          <div className="absolute inset-0 -z-10 bg-gradient-soft" />
          <h2 className="font-display text-3xl font-bold sm:text-4xl">
            Ready to make your photos pop?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Sign up free and get 5 high-resolution background removals every month.
          </p>
          <Link
            to="/signup"
            className="mt-6 inline-flex rounded-2xl bg-gradient-brand px-7 py-3 text-sm font-semibold text-white shadow-soft hover:shadow-glow transition"
          >
            Create free account
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
