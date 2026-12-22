import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Share2, Clock, Ban, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { tenantApi, fileApi } from '../services/api';
import { formatBytes, formatDateTime, formatCountdown, extractErrorMessage } from '../utils/format';
import { FileTypeBadge } from '../components/FileTypeBadge';
import { EmptyWorkspace } from '../components/EmptyWorkspace';

export function SharedFilesPage() {
  const { activeTenant, activeTenantId } = useAuth();
  const toast = useToast();
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);

  const loadShares = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await tenantApi.shares(activeTenantId);
      setShares(data.shares || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, toast]);

  useEffect(() => {
    loadShares();
  }, [loadShares]);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  if (!activeTenant) {
    return <EmptyWorkspace />;
  }

  async function handleRevoke(share) {
    try {
      await fileApi.revokeShare(share.id);
      toast.success('Share link revoked immediately.');
      await loadShares();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">Shared Links</h1>
          <p className="text-sm text-slate-500">
            All public share links expire strictly after 10 minutes. Tokens are stored exclusively as SHA-256 hashes.
          </p>
        </div>
        <button onClick={loadShares} className="btn-secondary py-2 text-xs self-start">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="rounded-xl bg-navy-50 border border-navy-200/70 px-4 py-3 flex items-start gap-3 text-xs text-navy-900">
        <ShieldCheck className="h-4 w-4 text-navy-600 shrink-0 mt-0.5" />
        <p>
          For security, raw share tokens are only shown once at creation time. Expired or revoked links automatically return <strong>HTTP 410 Gone</strong>, and invalid tokens return <strong>HTTP 404</strong>.
        </p>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-navy-600" />
          </div>
        ) : shares.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Share2 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700">No share links generated yet</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Generate a 10-minute public download link from the File Manager.
            </p>
            <Link to="/files" className="btn-primary py-2 text-xs">
              Open File Manager
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">File</th>
                  <th className="py-3.5 px-4">Created By</th>
                  <th className="py-3.5 px-4">Status / Countdown</th>
                  <th className="py-3.5 px-4">Downloads</th>
                  <th className="py-3.5 px-4">Expires At</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {shares.map((s) => {
                  const isLive = s.status === 'active' && new Date(s.expiresAt).getTime() > Date.now();
                  const statusLabel = s.status === 'revoked' ? 'Revoked' : isLive ? 'Active' : 'Expired';
                  const badgeClass = isLive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : s.status === 'revoked'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200';
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <FileTypeBadge extension={s.extension} iconOnly />
                          <div className="min-w-0">
                            <Link
                              to={`/files/${s.fileId}/preview`}
                              className="font-semibold text-slate-900 hover:text-navy-700 truncate block max-w-[220px]"
                            >
                              {s.fileName}
                            </Link>
                            <p className="text-xs text-slate-500">{formatBytes(s.sizeBytes)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{s.createdByName || 'Member'}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
                          <Clock className="h-3 w-3" />
                          {isLive ? formatCountdown(s.expiresAt) : statusLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-800">{s.accessCount}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(s.expiresAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {isLive ? (
                          <button
                            onClick={() => handleRevoke(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
                          >
                            <Ban className="h-3.5 w-3.5" /> Revoke
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
