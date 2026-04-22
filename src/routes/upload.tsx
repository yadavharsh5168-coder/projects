import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { Dropzone } from "@/components/Dropzone";
import { fileToDataUrl } from "@/services/bgRemoval";
import { imageStore } from "@/store/imageStore";

export const Route = createFileRoute("/upload")({ component: UploadPage });

function UploadPage() {
  const navigate = useNavigate();
  const handleFile = async (file: File) => {
    const dataUrl = await fileToDataUrl(file);
    imageStore.set({ originalDataUrl: dataUrl, processedUrl: null });
    navigate({ to: "/result" });
  };
  return (
    <PageShell>
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            Upload your <span className="text-gradient-brand">image</span>
          </h1>
          <p className="mt-3 text-muted-foreground">
            Drop a photo below — we'll remove the background instantly.
          </p>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <Dropzone onFile={handleFile} />
        </div>
      </section>
    </PageShell>
  );
}
