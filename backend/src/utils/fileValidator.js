const path = require('path');
const crypto = require('crypto');
const { ALLOWED_FILE_TYPES, TENANT_STORAGE_QUOTA_BYTES } = require('../config/constants');
const { AppError } = require('./errors');

/**
 * Sanitize user-supplied filename to prevent path traversal, null bytes,
 * control characters, and overly long names while keeping readability.
 */
function sanitizeFilename(originalName) {
  if (!originalName || typeof originalName !== 'string') {
    throw new AppError('Invalid filename.', 400, 'INVALID_FILENAME');
  }
  const base = path.basename(originalName.replace(/\\/g, '/'));
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw new AppError('Invalid filename.', 400, 'INVALID_FILENAME');
  }

  if (cleaned.length > 200) {
    const ext = path.extname(cleaned);
    const stem = path.basename(cleaned, ext).slice(0, 200 - ext.length);
    return `${stem}${ext}`;
  }
  return cleaned;
}

function normalizeFilename(name) {
  return name.trim().toLowerCase();
}

/**
 * Strict magic-byte signature validation.
 * Prevents extension/MIME spoofing (e.g., renaming .exe or .html to .pdf).
 */
function detectFileSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // PDF: "%PDF-" (25 50 44 46 2D)
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // JPG/JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // DOCX (Office Open XML ZIP): PK\x03\x04 and must contain Office XML markers
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  ) {
    const sample = buffer.toString('latin1', 0, Math.min(buffer.length, 65536));
    if (sample.includes('[Content_Types].xml') || sample.includes('word/')) {
      return 'docx';
    }
  }

  return null;
}

function getAllowedTypeByExtension(ext) {
  const lower = ext.toLowerCase();
  for (const typeDef of Object.values(ALLOWED_FILE_TYPES)) {
    if (typeDef.extensions.includes(lower)) return typeDef;
  }
  return null;
}

function validateUploadedFile(file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError('No file provided or file is empty.', 400, 'FILE_REQUIRED');
  }

  if (file.size > TENANT_STORAGE_QUOTA_BYTES || file.buffer.length > TENANT_STORAGE_QUOTA_BYTES) {
    throw new AppError(
      'File exceeds the 15 MB workspace storage quota.',
      413,
      'FILE_TOO_LARGE',
      { quotaBytes: TENANT_STORAGE_QUOTA_BYTES, fileSizeBytes: file.buffer.length }
    );
  }

  const sanitizedName = sanitizeFilename(file.originalname);
  const ext = path.extname(sanitizedName).toLowerCase();
  const typeDef = getAllowedTypeByExtension(ext);

  if (!typeDef) {
    throw new AppError(
      `Unsupported file type "${ext || 'unknown'}". Allowed types: PDF, PNG, JPG, DOCX.`,
      415,
      'UNSUPPORTED_FILE_TYPE'
    );
  }

  const declaredMime = (file.mimetype || '').toLowerCase();
  if (declaredMime && !typeDef.mimeTypes.includes(declaredMime)) {
    throw new AppError(
      `MIME type "${declaredMime}" does not match allowed type ${typeDef.label}.`,
      415,
      'MIME_TYPE_MISMATCH'
    );
  }

  const signatureType = detectFileSignature(file.buffer);
  if (!signatureType || signatureType !== typeDef.canonicalExtension) {
    throw new AppError(
      `File signature verification failed. The uploaded file content is not a valid ${typeDef.label} document.`,
      415,
      'INVALID_FILE_SIGNATURE'
    );
  }

  const canonicalMime =
    typeDef.canonicalExtension === 'jpg' ? 'image/jpeg' : typeDef.mimeTypes[0];

  const checksum = crypto.createHash('sha256').update(file.buffer).digest('hex');

  return {
    sanitizedName,
    normalizedName: normalizeFilename(sanitizedName),
    extension: typeDef.canonicalExtension,
    mimeType: canonicalMime,
    sizeBytes: file.buffer.length,
    checksum,
  };
}

module.exports = {
  sanitizeFilename,
  normalizeFilename,
  detectFileSignature,
  validateUploadedFile,
};
