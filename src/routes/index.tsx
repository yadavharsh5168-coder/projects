import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Sparkles, Zap, Shield, Wand2, ArrowRight } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { Dropzone } from "@/components/Dropzone";
import { fileToDataUrl } from "@/services/bgRemoval";
import { imageStore } from "@/store/imageStore";


export const Route = createFileRoute("/")({ component: Home });

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] as const },
  }),
};

function Home() {
  const navigate = useNavigate();

  const handleFile = async (file: File) => {
    const dataUrl = await fileToDataUrl(file);
    imageStore.set({ originalDataUrl: dataUrl, processedUrl: null });
    navigate({ to: "/result" });
  };

  const features = [
    { icon: Wand2, title: "Pixel-perfect edges", desc: "AI trained on millions of images delivers clean cutouts—even hair and fur." },
    { icon: Zap, title: "Built for speed", desc: "Most images process in under 2 seconds. No queue, no waiting room." },
    { icon: Shield, title: "Privacy first", desc: "Your images are processed securely and never used to train models." },
  ];

  return (
    <PageShell>
      {/* Animated Background Blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-primary/10 blur-3xl animate-blob" />
        <div className="absolute top-1/3 -right-40 h-80 w-80 rounded-full bg-secondary/10 blur-3xl animate-blob-2" />
        <div className="absolute -bottom-20 left-1/4 h-72 w-72 rounded-full bg-accent/8 blur-3xl animate-pulse-slow" />
      </div>

      {/* Hero */}
      <section className="relative pt-16 pb-10 sm:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-5xl font-bold">
            Cut backgrounds.
            <span className="text-gradient-brand animate-gradient-x">
              Keep the magic.
            </span>
          </h1>
          <motion.span
            initial="hidden" animate="show" variants={fadeUp}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur"
          >
            <Sparkles className="h-3 w-3 text-primary" />
            Powered by AI · 1-second background removal
          </motion.span>

          <motion.h1
            initial="hidden" animate="show" custom={1} variants={fadeUp}
            className="mt-6 font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl"
          >
            Cut backgrounds.{" "}
            <span className="text-gradient-brand bg-size-[200%_200%] animate-gradient-x bg-clip-text">Keep the magic.</span>
          </motion.h1>

          <motion.p
            initial="hidden" animate="show" custom={2} variants={fadeUp}
            className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg"
          >
            TrashCut AI removes backgrounds from any photo in seconds. Drag, drop, download a
            crisp transparent PNG. No skills required.
          </motion.p>

          <motion.div
            initial="hidden" animate="show" custom={3} variants={fadeUp}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <Link
              to="/upload"
              className="group inline-flex items-center gap-2 rounded-2xl bg-gradient-brand bg-size-[200%_200%] px-6 py-3 text-sm font-semibold text-white shadow-soft transition-all hover:shadow-glow hover:scale-[1.03] animate-gradient-x"
            >
              Try it free
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              to="/pricing"
              className="rounded-2xl border border-border bg-card/70 px-6 py-3 text-sm font-semibold backdrop-blur transition hover:bg-accent hover:scale-[1.03]"
            >
              See pricing
            </Link>
          </motion.div>
        </div>

        {/* Inline uploader */}
        <motion.div
          initial="hidden" animate="show" custom={4} variants={fadeUp}
          className="mx-auto mt-14 max-w-3xl"
        >
          <Dropzone onFile={handleFile} />
        </motion.div>
      </section>

      {/* Features */}
      <section className="py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              whileHover={{ y: -6 }}
              className="glass group rounded-3xl p-6 transition-shadow hover:shadow-glow"
            >
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-brand text-white shadow-soft transition-transform group-hover:rotate-6 group-hover:scale-110">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="glass relative overflow-hidden rounded-3xl p-10 text-center"
        >
          <div className="absolute inset-0 -z-10 bg-gradient-soft animate-gradient-x bg-size-[200%_200%]" />
          <motion.div
            className="absolute -top-10 left-1/4 h-40 w-40 rounded-full bg-gradient-brand opacity-30 blur-3xl"
            animate={{ x: [0, 40, 0], y: [0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
          />
          <h2 className="font-display text-3xl font-bold sm:text-4xl">
            Ready to make your photos pop?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Sign up free and get 5 high-resolution background removals every month.
          </p>
          <Link
            to="/signup"
            className="group mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-brand px-7 py-3 text-sm font-semibold text-white shadow-soft transition hover:shadow-glow hover:scale-[1.03]"
          >
            Create free account
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </motion.div>
      </section>
    </PageShell>
  );
}
