/**
 * CampusDrive Central Hackathon Configuration
 *
 * SINGLE SOURCE OF TRUTH for all fixed parameters.
 * NEVER modify these values.
 */

const TENANT_STORAGE_QUOTA_MB = 15;
const TENANT_STORAGE_QUOTA_BYTES = TENANT_STORAGE_QUOTA_MB * 1024 * 1024; // 15,728,640 bytes

const SHARE_LINK_EXPIRY_MINUTES = 10;
const SHARE_LINK_EXPIRY_MS = SHARE_LINK_EXPIRY_MINUTES * 60 * 1000; // 600,000 ms

const MAX_FILE_VERSIONS = 3;

const ALLOWED_FILE_TYPES = Object.freeze({
  pdf: Object.freeze({
    canonicalExtension: 'pdf',
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf'],
    label: 'PDF',
  }),
  png: Object.freeze({
    canonicalExtension: 'png',
    extensions: ['.png'],
    mimeTypes: ['image/png'],
    label: 'PNG',
  }),
  jpg: Object.freeze({
    canonicalExtension: 'jpg',
    extensions: ['.jpg', '.jpeg'],
    mimeTypes: ['image/jpeg', 'image/jpg'],
    label: 'JPG',
  }),
  docx: Object.freeze({
    canonicalExtension: 'docx',
    extensions: ['.docx'],
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream', // some browsers send generic MIME; magic-byte check still strictly enforced
    ],
    label: 'DOCX',
  }),
});

const ALLOWED_EXTENSIONS = Object.freeze(
  Object.values(ALLOWED_FILE_TYPES).flatMap((t) => t.extensions)
);

const ALLOWED_MIME_TYPES = Object.freeze([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ROLES = Object.freeze({
  OWNER: 'owner',
  MEMBER: 'member',
});

const ACTIVITY_ACTIONS = Object.freeze({
  UPLOAD: 'upload',
  DOWNLOAD: 'download',
  SHARE: 'share',
  RESTORE: 'restore',
  DELETE: 'delete',
  MEMBER_JOIN: 'member_join',
  MEMBER_REMOVE: 'member_remove',
  ROLE_UPDATE: 'role_update',
  TENANT_CREATE: 'tenant_create',
  INVITE_CREATE: 'invite_create',
  SHARE_REVOKE: 'share_revoke',
});

const HACKATHON_META = Object.freeze({
  PROBLEM_NUMBER: 3,
  APP_NAME: 'CampusDrive',
  INSTITUTION: 'ABES Engineering College',
});

const AVATAR_COLORS = Object.freeze([
  '#0f2356',
  '#1d36d8',
  '#2563eb',
  '#0284c7',
  '#0d9488',
  '#4f46e5',
  '#334155',
]);

function getPublicConfig() {
  return {
    appName: HACKATHON_META.APP_NAME,
    institution: HACKATHON_META.INSTITUTION,
    problemNumber: HACKATHON_META.PROBLEM_NUMBER,
    tenantStorageQuotaMB: TENANT_STORAGE_QUOTA_MB,
    tenantStorageQuotaBytes: TENANT_STORAGE_QUOTA_BYTES,
    shareLinkExpiryMinutes: SHARE_LINK_EXPIRY_MINUTES,
    maxFileVersions: MAX_FILE_VERSIONS,
    allowedFileTypes: Object.values(ALLOWED_FILE_TYPES).map((t) => t.label),
    allowedExtensions: ALLOWED_EXTENSIONS,
    roles: [ROLES.OWNER, ROLES.MEMBER],
  };
}

module.exports = {
  TENANT_STORAGE_QUOTA_MB,
  TENANT_STORAGE_QUOTA_BYTES,
  SHARE_LINK_EXPIRY_MINUTES,
  SHARE_LINK_EXPIRY_MS,
  MAX_FILE_VERSIONS,
  ALLOWED_FILE_TYPES,
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  ROLES,
  ACTIVITY_ACTIONS,
  HACKATHON_META,
  AVATAR_COLORS,
  getPublicConfig,
};
