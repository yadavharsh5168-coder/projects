const pdfParse = require('pdf-parse');
const { env } = require('../config/env');

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'will', 'have', 'been',
  'were', 'their', 'about', 'which', 'would', 'there', 'could', 'should', 'other', 'into',
  'more', 'some', 'such', 'than', 'them', 'then', 'only', 'also', 'over', 'after', 'before',
  'most', 'many', 'make', 'made', 'like', 'just', 'very', 'when', 'where', 'what', 'while',
  'does', 'done', 'each', 'both', 'same', 'between', 'through', 'during', 'being', 'these',
  'those', 'under', 'using', 'used', 'based', 'within', 'including', 'document', 'page',
  'abes', 'college', 'http', 'https', 'www', 'com', 'org', 'pdf', 'file',
]);

function extractKeywords(text, limit = 5) {
  const counts = new Map();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && w.length <= 24 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  for (const word of words) {
    counts.set(word, (counts.get(word) || 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function buildExtractiveSummary(text, maxSentences = 3) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 320);

  if (sentences.length === 0) {
    return cleaned.slice(0, 320) + (cleaned.length > 320 ? '...' : '');
  }

  const topKeywords = new Set(extractKeywords(cleaned, 10));
  const scored = sentences.slice(0, 25).map((sentence, idx) => {
    const words = sentence.toLowerCase().split(/\W+/);
    let score = words.reduce((acc, w) => acc + (topKeywords.has(w) ? 1 : 0), 0);
    if (idx === 0) score += 2; // Slight lead-sentence boost
    return { sentence, idx, score };
  });

  const chosen = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx)
    .map((s) => s.sentence);

  return chosen.join(' ');
}

async function callHuggingFaceSummary(text) {
  if (!env.huggingFaceApiKey) return null;
  const truncated = text.replace(/\s+/g, ' ').trim().slice(0, 3500);
  if (truncated.length < 80) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(
      `https://api-inference.huggingface.co/models/${env.huggingFaceSummaryModel}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.huggingFaceApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: truncated,
          parameters: { max_length: 130, min_length: 30, do_sample: false },
        }),
        signal: controller.signal,
      }
    );

    if (!response.ok) return null;
    const data = await response.json();
    if (Array.isArray(data) && data[0]?.summary_text) {
      return data[0].summary_text.trim();
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Non-blocking AI PDF intelligence pipeline.
 * Runs asynchronously after the upload response has already been sent.
 */
async function processPdfIntelligence({ db, fileId, buffer, filename }) {
  try {
    const parsed = await pdfParse(buffer);
    const rawText = (parsed?.text || '').trim();

    if (rawText.length < 20) {
      await db.query(
        `UPDATE files
         SET ai_summary = $2,
             ai_tags = $3,
             ai_status = 'completed',
             ai_provider = 'extractive-local'
         WHERE id = $1`,
        [
          fileId,
          `PDF "${filename}" contains minimal selectable text (it may be scanned or image-based).`,
          ['pdf', 'document', 'scanned'],
        ]
      );
      return;
    }

    let summary = await callHuggingFaceSummary(rawText);
    let provider = 'huggingface';

    if (!summary) {
      summary = buildExtractiveSummary(rawText, 3);
      provider = 'extractive-local';
    }

    const tags = extractKeywords(rawText, 5);
    const finalTags = tags.length >= 3 ? tags : [...new Set([...tags, 'pdf', 'document', 'notes'])].slice(0, 4);

    await db.query(
      `UPDATE files
       SET ai_summary = $2,
           ai_tags = $3,
           ai_status = 'completed',
           ai_provider = $4
       WHERE id = $1`,
      [fileId, summary, finalTags, provider]
    );
  } catch (err) {
    console.error(`[AI] PDF intelligence failed for file ${fileId}:`, err.message);
    try {
      await db.query(
        `UPDATE files SET ai_status = 'failed', ai_provider = NULL WHERE id = $1`,
        [fileId]
      );
    } catch {
      // Ignore secondary DB failure (e.g., if file was deleted mid-processing)
    }
  }
}

module.exports = {
  extractKeywords,
  buildExtractiveSummary,
  processPdfIntelligence,
};
