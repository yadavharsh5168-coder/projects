import { formatMB } from '../utils/format';
import { HardDrive } from 'lucide-react';

export function QuotaMeter({ usedBytes = 0, quotaBytes = 15 * 1024 * 1024, compact = false }) {
  const pct = Math.min(100, quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0);
  const remaining = Math.max(0, quotaBytes - usedBytes);
  const barColor =
    pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-navy-600';

  if (compact) {
    return (
      <div className="rounded-xl bg-navy-900/50 p-3.5 border border-white/10">
        <div className="flex items-center justify-between text-xs text-navy-100 mb-2">
          <span className="flex items-center gap-1.5 font-medium">
            <HardDrive className="h-3.5 w-3.5 text-navy-300" />
            Storage
          </span>
          <span className="font-semibold text-white">{pct.toFixed(0)}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pct >= 90 ? 'bg-rose-400' : pct >= 70 ? 'bg-amber-400' : 'bg-blue-400'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-navy-200">
          {formatMB(usedBytes)} of {formatMB(quotaBytes, 0)} used
        </p>
      </div>
    );
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-navy-50 text-navy-700 flex items-center justify-center">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">15 MB Workspace Quota</h3>
            <p className="text-xs text-slate-500">All retained file versions count toward this limit</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-lg font-extrabold text-navy-950">{pct.toFixed(1)}%</span>
          <span className="block text-xs text-slate-500">{formatMB(remaining)} remaining</span>
        </div>
      </div>

      <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between text-xs font-medium text-slate-600">
        <span>Used: <strong className="text-slate-900">{formatMB(usedBytes)}</strong></span>
        <span>Limit: <strong className="text-slate-900">{formatMB(quotaBytes, 0)}</strong></span>
      </div>
    </div>
  );
}
