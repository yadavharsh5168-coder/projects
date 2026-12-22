import { useState, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { BarChart3, Upload, Download, Share2, Files, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { tenantApi } from '../services/api';
import { formatMB, extractErrorMessage } from '../utils/format';
import { QuotaMeter } from '../components/QuotaMeter';
import { EmptyWorkspace } from '../components/EmptyWorkspace';

const PIE_COLORS = ['#0f2356', '#2547ea', '#0284c7', '#0d9488'];

export function AnalyticsPage() {
  const { activeTenant, activeTenantId } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await tenantApi.analytics(activeTenantId);
      setData(res);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (!activeTenant) {
    return <EmptyWorkspace />;
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-navy-600" />
      </div>
    );
  }

  const summary = data?.summary || {};
  const historyChart = (data?.storageHistory || []).map((p, idx) => ({
    label: new Date(p.recordedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) || `#${idx + 1}`,
    usedMB: p.usedMB,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">Storage Analytics</h1>
        <p className="text-sm text-slate-500">
          Real-time storage consumption, file type breakdown, and club collaboration insights.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: 'Total Uploads', value: summary.totalUploads ?? 0, icon: Upload, cls: 'bg-navy-50 text-navy-700' },
          { label: 'Total Downloads', value: summary.totalDownloads ?? 0, icon: Download, cls: 'bg-emerald-50 text-emerald-700' },
          { label: 'Share Links Created', value: summary.totalShares ?? 0, icon: Share2, cls: 'bg-indigo-50 text-indigo-700' },
          { label: 'Stored Versions', value: summary.totalVersions ?? 0, icon: Files, cls: 'bg-blue-50 text-blue-700' },
        ].map(({ label, value, icon: Icon, cls }) => (
          <div key={label} className="card p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-2 text-2xl font-extrabold text-navy-950">{value}</p>
            </div>
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${cls}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      <QuotaMeter usedBytes={summary.usedBytes} quotaBytes={summary.quotaBytes} />

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Storage Usage Over Time */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-1">Storage Usage History (MB)</h2>
          <p className="text-xs text-slate-500 mb-4">Tracks every upload, restore, and delete snapshot</p>
          {historyChart.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historyChart}>
                  <defs>
                    <linearGradient id="navyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1d36d8" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#1d36d8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} domain={[0, 15]} />
                  <Tooltip formatter={(val) => [`${val} MB`, 'Used']} />
                  <Area type="monotone" dataKey="usedMB" stroke="#1d36d8" strokeWidth={2.5} fill="url(#navyFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* File Type Distribution */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-1">File Type Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Total storage footprint by allowed document format</p>
          {!data?.fileTypeDistribution?.length ? (
            <EmptyChart />
          ) : (
            <div className="h-64 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.fileTypeDistribution}
                    dataKey="bytes"
                    nameKey="type"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {data.fileTypeDistribution.map((entry, idx) => (
                      <Cell key={entry.type} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatMB(val, 3)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Uploads & Downloads Statistics */}
        <div className="card p-6 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900 mb-1">Tenant Activity (Last 14 Days)</h2>
          <p className="text-xs text-slate-500 mb-4">Daily uploads, downloads, and temporary share links generated</p>
          {!data?.dailyActivity?.length ? (
            <EmptyChart />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dailyActivity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="uploads" name="Uploads" fill="#0f2356" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="downloads" name="Downloads" fill="#2547ea" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="shares" name="Shares" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400">
      <BarChart3 className="h-9 w-9 mb-2 opacity-40" />
      <p className="text-xs font-medium">Upload or interact with files to populate this chart</p>
    </div>
  );
}
