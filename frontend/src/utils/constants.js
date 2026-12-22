/**
 * Default client fallback constants matching backend/src/config/constants.js.
 * Live values are also retrieved from GET /api/config.
 */
export const FIXED_CONFIG = Object.freeze({
  appName: 'CampusDrive',
  institution: 'ABES Engineering College',
  tenantStorageQuotaMB: 15,
  tenantStorageQuotaBytes: 15 * 1024 * 1024,
  shareLinkExpiryMinutes: 10,
  maxFileVersions: 3,
  allowedFileTypes: ['PDF', 'PNG', 'JPG', 'DOCX'],
  allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg', '.docx'],
  roles: ['owner', 'member'],
});
