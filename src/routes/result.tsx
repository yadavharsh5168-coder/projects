import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { Loader } from "@/components/Loader";
import { CompareSlider } from "@/components/CompareSlider";
import { imageStore } from "@/store/imageStore";
import { removeBackground } from "@/services/bgRemoval";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/result")({ component: ResultPage });

function ResultPage() {
  const navigate = useNavigate();
  const [original, setOriginal] = useState<string | null>(null);
  const [processed, setProcessed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { originalDataUrl, processedUrl, originalFile } = imageStore.get();
    if (!originalDataUrl) {
      navigate({ to: "/upload" });
      return;
    }
    setOriginal(originalDataUrl);
    if (processedUrl) {
      setProcessed(processedUrl);
      setLoading(false);
      return;
    }
    (async () => {
      try {
        // Use the original File for binary upload to webhook
        const fileToUse = originalFile || await dataUrlToFile(originalDataUrl);
        const processedImageUrl = await removeBackground(fileToUse);
        setProcessed(processedImageUrl);
        imageStore.set({ processedUrl: processedImageUrl });
        // Log usage if signed in
        const { data } = await supabase.auth.getUser();
        if (data.user) {
          await supabase.from("usage_logs").insert({
            user_id: data.user.id,
            processed_url: processedImageUrl,
            status: "success",
          });
        }
      } catch (e: any) {
        setError(e.message ?? "Something went wrong.");
      } finally {
        setLoading(false);
      }
    })();
  }, [navigate]);

  // Helper to convert data URL back to File if needed
  async function dataUrlToFile(dataUrl: string): Promise<File> {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return new File([blob], "image.png", { type: blob.type || "image/png" });
  }

  const downloadHref = processed ?? "";

  return (
    <PageShell>
      <section className="py-12">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            {loading ? "Working some magic…" : error ? "Hmm, something went wrong" : "Done!"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {loading
              ? "Our AI is carefully cutting your subject from the background."
              : error
                ? error
                : "Drag the slider to compare. Click download to save your transparent PNG."}
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-3xl">
          {loading && <Loader />}
          {!loading && error && (
            <div className="glass rounded-3xl p-8 text-center">
              <p className="text-sm text-muted-foreground">{error}</p>
              <Link
                to="/upload"
                className="mt-6 inline-flex rounded-2xl bg-gradient-brand px-6 py-3 text-sm font-semibold text-white shadow-soft hover:shadow-glow"
              >
                Try another image
              </Link>
            </div>
          )}
          {!loading && !error && original && processed && (
            <>
              <CompareSlider before={original} after={processed} />
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={downloadHref}
                  download="trashcut-ai.png"
                  className="rounded-2xl bg-gradient-brand px-6 py-3 text-sm font-semibold text-white shadow-soft hover:shadow-glow transition"
                >
                  Download PNG
                </a>
                <Link
                  to="/upload"
                  className="rounded-2xl border border-border bg-card/70 px-6 py-3 text-sm font-semibold hover:bg-accent transition"
                >
                  New image
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </PageShell>
  );
}
