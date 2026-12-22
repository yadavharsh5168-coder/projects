const multer = require('multer');
const { TENANT_STORAGE_QUOTA_BYTES } = require('../config/constants');

/**
 * STRICT MEMORY-ONLY storage.
 * Uploaded files are NEVER written to backend local disk.
 */
const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: TENANT_STORAGE_QUOTA_BYTES,
    files: 1,
    fields: 10,
  },
}).single('file');

module.exports = { uploadSingle };
