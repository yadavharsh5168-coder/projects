const { createClient } = require('@supabase/supabase-js');
const { env } = require('./env');
const { AppError } = require('../utils/errors');

let client = null;

function isConfigured() {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseServiceRoleKey &&
      !env.supabaseUrl.includes('[PROJECT-REF]') &&
      !env.supabaseServiceRoleKey.includes('your_supabase_service_role_key')
  );
}

function getClient() {
  if (!isConfigured()) {
    throw new AppError(
      'Cloud object storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
      503,
      'STORAGE_NOT_CONFIGURED'
    );
  }
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return client;
}

/**
 * Supabase Storage adapter (PRIVATE bucket only, zero local disk usage).
 */
const storage = {
  isConfigured,

  async uploadBuffer(objectPath, buffer, contentType) {
    const supabase = getClient();
    const { error } = await supabase.storage
      .from(env.supabaseBucket)
      .upload(objectPath, buffer, {
        contentType,
        upsert: false,
        cacheControl: 'private, max-age=0',
      });
    if (error) {
      throw new AppError(`Cloud storage upload failed: ${error.message}`, 502, 'STORAGE_UPLOAD_FAILED');
    }
    return { path: objectPath };
  },

  async createSignedUrl(objectPath, expiresInSeconds = env.signedUrlExpirySeconds, options = {}) {
    const supabase = getClient();
    const signedOptions = {};
    if (options.download) {
      signedOptions.download = options.download;
    }
    const { data, error } = await supabase.storage
      .from(env.supabaseBucket)
      .createSignedUrl(objectPath, expiresInSeconds, signedOptions);

    if (error || !data?.signedUrl) {
      throw new AppError(
        `Failed to generate signed download URL: ${error?.message || 'unknown error'}`,
        502,
        'STORAGE_SIGN_FAILED'
      );
    }
    return data.signedUrl;
  },

  async copyObject(sourcePath, destinationPath) {
    const supabase = getClient();
    const { error } = await supabase.storage
      .from(env.supabaseBucket)
      .copy(sourcePath, destinationPath);
    if (error) {
      throw new AppError(`Cloud storage copy failed: ${error.message}`, 502, 'STORAGE_COPY_FAILED');
    }
    return { path: destinationPath };
  },

  async deleteObjects(objectPaths) {
    const paths = (Array.isArray(objectPaths) ? objectPaths : [objectPaths]).filter(Boolean);
    if (paths.length === 0) return;
    if (!isConfigured()) return;
    const supabase = getClient();
    const { error } = await supabase.storage.from(env.supabaseBucket).remove(paths);
    if (error) {
      console.error('[Storage] Failed to delete objects:', paths, error.message);
    }
  },
};

module.exports = { storage };
