const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { uploadSingle } = require('../middleware/upload');
const { asyncHandler } = require('../middleware/errorHandler');

function createFileRoutes(fileController, shareController, { uploadLimiter }) {
  const router = express.Router();
  router.use(requireAuth);

  router.post('/', uploadLimiter, uploadSingle, asyncHandler(fileController.uploadFile));
  router.get('/', asyncHandler(fileController.listFiles));
  router.get('/:id', asyncHandler(fileController.getFile));
  router.get('/:id/download', asyncHandler(fileController.downloadFile));
  router.delete('/:id', asyncHandler(fileController.deleteFile));

  // Versioning
  router.get('/:id/versions', asyncHandler(fileController.listVersions));
  router.post('/:id/restore/:versionId', asyncHandler(fileController.restoreVersion));

  // Sharing
  router.post('/:id/share', asyncHandler(shareController.createShareLink));

  return router;
}

module.exports = { createFileRoutes };
