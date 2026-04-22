// n8n webhook for AI background removal.
// Set this to your deployed n8n webhook URL, e.g.:
//   https://your-n8n-host.com/webhook/remove-bg
// The endpoint should accept { image: <base64 data URL> } and return
// { processedImageUrl: string } (https URL or data URL).
export const N8N_REMOVE_BG_WEBHOOK =
  (typeof window !== "undefined" && (window as any).__N8N_REMOVE_BG_URL__) ||
  "https://example.com/webhook/remove-bg";

export type RemoveBgResult = { processedImageUrl: string };

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function removeBackground(imageDataUrl: string): Promise<RemoveBgResult> {
  if (!N8N_REMOVE_BG_WEBHOOK || N8N_REMOVE_BG_WEBHOOK.includes("example.com")) {
    throw new Error(
      "n8n webhook not configured. Set N8N_REMOVE_BG_WEBHOOK in src/services/bgRemoval.ts."
    );
  }
  const res = await fetch(N8N_REMOVE_BG_WEBHOOK, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: imageDataUrl }),
  });
  if (!res.ok) throw new Error(`Background removal failed (${res.status})`);
  const data = await res.json();
  const url: string | undefined = data.processedImageUrl ?? data.url ?? data.image;
  if (!url) throw new Error("Webhook returned no processedImageUrl");
  return { processedImageUrl: url };
}
