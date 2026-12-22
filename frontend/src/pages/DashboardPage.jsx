import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Files,
  Users,
  HardDrive,
  Database,
  Upload,
  ArrowRight,
  Clock,
  Share2,
  Download,
  RotateCcw,
  Trash2,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { tenantApi, fileApi } from '../services/api';
import { formatBytes, formatMB, formatRelativeTime, extractErrorMessage } from '../utils/format';
import { QuotaMeter } from '../components/QuotaMeter';
import { FileTypeBadge } from '../components/FileTypeBadge';
import { EmptyWorkspace } from '../components/EmptyWorkspace';

const ACTION_META = {
  upload: { icon: Upload, color: 'text-navy-700 bg-navy-50', label: 'Uploaded' },
  download: { icon: Download, color: 'text-emerald-700 bg-emerald-50', label: 'Downloaded' },
  share: { icon: Share2, color: 'text-indigo-700 bg-indigo-50', label: 'Shared' },
  restore: { icon: RotateCcw, color: 'text-amber-700 bg-amber-50', label: 'Restored' },
  delete: { icon: Trash2, color: 'text-rose-700 bg-rose-50', label: 'Deleted' },
  member_join: { icon: Users, color: 'text-sky-700 bg-sky-50', label: 'Joined' },
  tenant_create: { icon: Database, color: 'text-navy-700 bg-navy-50', label: 'Created' },
};

export function DashboardPage() {
  const { activeTenant, activeTenantId, updateTenantQuota } = useAuth();
  const toast = useToast();

  const [usage, setUsage] = useState(null);
  const [recentFiles, setRecentFiles] = useState([]);
  const [activity, setActivity] = useState([]);
  const [inviteCode, setInviteCode] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [tenantDetail, usageData, filesData, activityData] = await Promise.all([
        tenantApi.get(activeTenantId),
        tenantApi.usage(activeTenantId),
        fileApi.list({ tenantId: activeTenantId, sortBy: 'updatedAt', sortOrder: 'desc' }),
        tenantApi.activity(activeTenantId, { limit: 8 }),
      ]);
      setUsage(usageData);
      updateTenantQuota(activeTenantId, usageData);
      setRecentFiles((filesData.files || []).slice(0, 5));
      setActivity(activityData.activity || []);
      setInviteCode(tenantDetail.activeInvitation?.code || null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, toast, updateTenantQuota]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!activeTenant) {
    return <EmptyWorkspace />;
  }

  async function copyInvite() {
    if (!inviteCode) return;
    await navigator.clipboard.writeText(inviteCode);
    setCopied(true);
    toast.success('Invite code copied!');
    setTimeout(() => setCopied(false), 1800);
  }

  const statCards = [
    {
      label: 'Total Files',
      value: usage?.fileCount ?? activeTenant.fileCount ?? 0,
      sub: `${usage?.versionCount ?? 0} total versions`,
      icon: Files,
      accent: 'bg-navy-50 text-navy-700',
    },
    {
      label: 'Total Members',
      value: usage?.memberCount ?? activeTenant.memberCount ?? 1,
      sub: activeTenant.role === 'owner' ? 'You are Owner' : 'Member access',
      icon: Users,
      accent: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Used Storage',
      value: formatMB(usage?.usedBytes ?? activeTenant.usedBytes),
      sub: `${usage?.usagePercent ?? activeTenant.usagePercent ?? 0}% of 15 MB`,
      icon: HardDrive,
      accent: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Remaining Storage',
      value: formatMB(usage?.remainingBytes ?? activeTenant.remainingBytes),
      sub: 'Available for uploads',
      icon: Database,
      accent: 'bg-emerald-50 text-emerald-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-navy-700 p-6 sm:p-7 text-white shadow-elevated flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-wide uppercase">
            {activeTenant.role} Workspace
          </span>
          <h1 className="mt-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
            {activeTenant.name}
          </h1>
          <p className="mt-1 text-sm text-navy-100/85 max-w-xl">
            {activeTenant.description || `${activeTenant.department} private cloud repository with 15 MB isolated storage.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {inviteCode && (
            <button
              onClick={copyInvite}
              className="flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-3.5 py-2.5 text-xs font-semibold transition"
            >
              <span className="text-navy-200">Invite:</span>
              <span className="font-mono tracking-wider text-white">{inviteCode}</span>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}
          <Link to="/files" className="inline-flex items-center gap-2 rounded-xl bg-white text-navy-950 hover:bg-navy-50 px-4 py-2.5 text-sm font-bold shadow-sm transition">
            <Upload className="h-4 w-4" /> Upload File
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map(({ label, value, sub, icon: Icon, accent }) => (
          <div key={label} className="card p-5 transition hover:shadow-elevated">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-extrabold text-navy-950">{loading ? '—' : value}</p>
                <p className="mt-1 text-xs text-slate-500">{sub}</p>
              </div>
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 15 MB Quota Meter */}
      <QuotaMeter
        usedBytes={usage?.usedBytes ?? activeTenant.usedBytes}
        quotaBytes={usage?.quotaBytes ?? activeTenant.quotaBytes}
      />

      {/* Recent Uploads & Activity */}
      <div className="grid lg:grid-cols-5 gap-6">
        {/* Recent Uploads */}
        <div className="card lg:col-span-3 flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Recent Uploads</h2>
            <Link to="/files" className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-navy-600" />
            </div>
          ) : recentFiles.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center">
              <Files className="h-10 w-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-700">No files uploaded yet</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Upload PDF, PNG, JPG, or DOCX documents to share with your club.
              </p>
              <Link to="/files" className="btn-accent py-2 text-xs">
                <Upload className="h-3.5 w-3.5" /> Go to File Manager
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentFiles.map((file) => (
                <Link
                  key={file.id}
                  to={`/files/${file.id}/preview`}
                  className="flex items-center gap-3.5 px-6 py-3.5 hover:bg-slate-50/80 transition"
                >
                  <FileTypeBadge extension={file.extension} iconOnly />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">{file.name}</p>
                    <p className="text-xs text-slate-500">
                      v{file.latestVersionNumber} • {formatBytes(file.currentSizeBytes)} • by {file.uploaderName || 'Member'}
                    </p>
                  </div>
                  <div className="text-right shrink-0 hidden sm:block">
                    <FileTypeBadge extension={file.extension} />
                    <p className="text-[11px] text-slate-400 mt-1">{formatRelativeTime(file.updatedAt)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="card lg:col-span-2 flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Recent Activity</h2>
            <Link to="/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900">
              Audit log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-navy-600" />
            </div>
          ) : activity.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center">
              <Clock className="h-10 w-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-700">No recent activity</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activity.slice(0, 6).map((item) => {
                const meta = ACTION_META[item.action] || {
                  icon: Clock,
                  color: 'text-slate-600 bg-slate-100',
                  label: item.action,
                };
                const Icon = meta.icon;
                return (
                  <div key={item.id} className="flex items-start gap-3 px-5 py-3.5">
                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-700 leading-snug">
                        <strong className="font-semibold text-slate-900">{item.userName}</strong>{' '}
                        {meta.label.toLowerCase()}{' '}
                        {item.fileName ? (
                          <strong className="font-semibold text-navy-900">{item.fileName}</strong>
                        ) : (
                          'the workspace'
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatRelativeTime(item.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
