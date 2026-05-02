// n8n webhook for AI background removal.
// Set this to your deployed n8n webhook URL, e.g.:
//   https://mrharsh8445.app.n8n.cloud/webhook/remove-background
// The endpoint should accept binary image data and return the processed image.
export const N8N_REMOVE_BG_WEBHOOK =
  (typeof window !== "undefined" && (window as any).__N8N_REMOVE_BG_URL__) ||
  "https://mrharsh8445.app.n8n.cloud/webhook/remove-background";

export type RemoveBgResult = { processedImageUrl: string };

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function removeBackground(imageFile: File): Promise<string> {
  if (!N8N_REMOVE_BG_WEBHOOK || N8N_REMOVE_BG_WEBHOOK.includes("example.com")) {
    throw new Error(
      "n8n webhook not configured. Set N8N_REMOVE_BG_WEBHOOK in src/services/bgRemoval.ts."
    );
  }

  // Send image as FormData with key 'file'
  const formData = new FormData();
  formData.append('file', imageFile);

  const response = await fetch(N8N_REMOVE_BG_WEBHOOK, {
    method: "POST",
    body: formData,
    // Do NOT set Content-Type header, browser will set it automatically
  });

  if (!response.ok) throw new Error(`Background removal failed (${response.status})`);

  const responseText = await response.text();
  if (!responseText) {
    throw new Error("Webhook returned an empty response.");
  }

  try {
    const data = JSON.parse(responseText);
    const url: string | undefined = data.url ?? data.processedImageUrl ?? data.image;
    if (!url) throw new Error("Webhook returned no URL");
    return url;
  } catch (error) {
    throw new Error("Failed to parse JSON response from webhook: " + error);
  }
}

// Add this function to save responses to local storage
function saveToHistory(original: string, processed: string) {
  const history = JSON.parse(localStorage.getItem('imageHistory') || '[]');
  history.push({ original, processed, timestamp: Date.now() });
  localStorage.setItem('imageHistory', JSON.stringify(history));
}

// Call saveToHistory after processing the image
export function saveImageToHistory(originalDataUrl: string, processedUrl: string) {
  saveToHistory(originalDataUrl, processedUrl);
}
