import { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Upload,
  Download,
  Share2,
  RotateCcw,
  Trash2,
  Users,
  RefreshCw,
  Loader2,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { tenantApi } from '../services/api';
import { formatDateTime, extractErrorMessage } from '../utils/format';
import { EmptyWorkspace } from '../components/EmptyWorkspace';

const FILTERS = [
  { value: 'all', label: 'All Events' },
  { value: 'upload', label: 'Uploads' },
  { value: 'download', label: 'Downloads' },
  { value: 'share', label: 'Shares' },
  { value: 'restore', label: 'Restores' },
  { value: 'delete', label: 'Deletes' },
  { value: 'member_join', label: 'Joins' },
];

const BADGES = {
  upload: { icon: Upload, cls: 'bg-navy-50 text-navy-700 border-navy-200', label: 'UPLOAD' },
  download: { icon: Download, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'DOWNLOAD' },
  share: { icon: Share2, cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', label: 'SHARE' },
  restore: { icon: RotateCcw, cls: 'bg-amber-50 text-amber-700 border-amber-200', label: 'RESTORE' },
  delete: { icon: Trash2, cls: 'bg-rose-50 text-rose-700 border-rose-200', label: 'DELETE' },
  member_join: { icon: Users, cls: 'bg-sky-50 text-sky-700 border-sky-200', label: 'MEMBER JOIN' },
  member_remove: { icon: Users, cls: 'bg-slate-100 text-slate-700 border-slate-200', label: 'MEMBER REMOVE' },
  tenant_create: { icon: Building2, cls: 'bg-navy-50 text-navy-700 border-navy-200', label: 'WORKSPACE' },
};

export function ActivityLogsPage() {
  const { activeTenant, activeTenantId } = useAuth();
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await tenantApi.activity(activeTenantId, {
        limit: 100,
        action: actionFilter !== 'all' ? actionFilter : undefined,
      });
      setLogs(data.activity || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, actionFilter, toast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  if (!activeTenant) {
    return <EmptyWorkspace />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">Activity Logs</h1>
          <p className="text-sm text-slate-500">
            Immutable audit trail tracking every upload, download, share, restore, and delete.
          </p>
        </div>
        <button onClick={loadLogs} className="btn-secondary py-2 text-xs self-start">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setActionFilter(f.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              actionFilter === f.value
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-navy-600" />
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center">
            <Activity className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No events match this filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Action</th>
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">File / Target</th>
                  <th className="py-3.5 px-4">Details</th>
                  <th className="py-3.5 px-5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {logs.map((log) => {
                  const badge = BADGES[log.action] || {
                    icon: Activity,
                    cls: 'bg-slate-100 text-slate-700 border-slate-200',
                    label: log.action.toUpperCase(),
                  };
                  const Icon = badge.icon;
                  const metaText = log.metadata?.viaShareLink
                    ? 'Public share link download'
                    : log.metadata?.versionNumber
                      ? `Version v${log.metadata.versionNumber}`
                      : log.metadata?.restoredFromVersion
                        ? `v${log.metadata.restoredFromVersion} → v${log.metadata.newVersionNumber}`
                        : log.metadata?.inviteCode
                          ? `Code: ${log.metadata.inviteCode}`
                          : '—';

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}>
                          <Icon className="h-3.5 w-3.5" />
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 text-xs">{log.userName}</p>
                        {log.userEmail && <p className="text-[11px] text-slate-400">{log.userEmail}</p>}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-800 text-xs max-w-[240px] truncate">
                        {log.fileName || activeTenant.name}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">{metaText}</td>
                      <td className="py-3.5 px-5 text-right text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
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
