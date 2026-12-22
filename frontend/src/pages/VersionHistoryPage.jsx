import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, History, RotateCcw, Download, CheckCircle2, Loader2, Shield } from 'lucide-react';
import { fileApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { formatBytes, formatDateTime, extractErrorMessage } from '../utils/format';
import { FileTypeBadge } from '../components/FileTypeBadge';

export function VersionHistoryPage() {
  const { id } = useParams();
  const toast = useToast();
  const { activeTenantId, updateTenantQuota } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState(null);

  const loadVersions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fileApi.versions(id);
      setData(res);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  async function handleRestore(version) {
    if (!window.confirm(`Restore version v${version.versionNumber} as the new active version?`)) return;
    setRestoringId(version.id);
    try {
      const res = await fileApi.restore(id, version.id);
      if (activeTenantId) updateTenantQuota(activeTenantId, res.quota);
      toast.success(res.message);
      await loadVersions();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRestoringId(null);
    }
  }

  async function handleDownloadVersion(version) {
    try {
      const res = await fileApi.download(id, { versionId: version.id });
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-navy-600" />
      </div>
    );
  }

  if (!data?.file) {
    return (
      <div className="card p-12 text-center">
        <p className="text-base font-bold text-slate-900">File not found</p>
        <Link to="/files" className="btn-primary mt-4">Back to File Manager</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-start gap-3">
        <Link to={`/files/${id}/preview`} className="btn-secondary p-2.5 shrink-0">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">Version History</h1>
            <FileTypeBadge extension={data.file.extension} />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {data.file.name} • Showing {data.versions.length} of {data.maxVersions} maximum retained versions
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-navy-50 border border-navy-200/70 px-4 py-3 flex items-start gap-3 text-xs text-navy-900">
        <Shield className="h-4 w-4 text-navy-600 shrink-0 mt-0.5" />
        <p>
          CampusDrive automatically keeps the latest <strong>3 versions</strong> per file. Older versions are purged from both PostgreSQL and Supabase Storage to reclaim workspace quota immediately. All retained versions count toward your 15 MB limit.
        </p>
      </div>

      <div className="space-y-3">
        {data.versions.map((v) => (
          <div
            key={v.id}
            className={`card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
              v.isCurrent ? 'border-navy-400 ring-1 ring-navy-200/70 bg-navy-50/25' : ''
            }`}
          >
            <div className="flex items-start gap-4 min-w-0">
              <div
                className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 font-extrabold text-sm ${
                  v.isCurrent ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                v{v.versionNumber}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-slate-900">Version {v.versionNumber}</p>
                  {v.isCurrent && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Current Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {formatBytes(v.sizeBytes)} • Uploaded by {v.uploaderName || 'Member'} • {formatDateTime(v.createdAt)}
                </p>
                <p className="text-[11px] font-mono text-slate-400 mt-1 truncate max-w-md">
                  SHA-256: {v.checksumSha256}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => handleDownloadVersion(v)}
                className="btn-secondary py-2 px-3 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Download
              </button>
              {!v.isCurrent && (
                <button
                  onClick={() => handleRestore(v)}
                  disabled={restoringId === v.id}
                  className="btn-accent py-2 px-3 text-xs"
                >
                  {restoringId === v.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Restore
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {data.versions.length === 0 && (
        <div className="card p-12 text-center">
          <History className="h-10 w-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No versions available</p>
        </div>
      )}
    </div>
  );
}
