import { useState, useEffect } from 'react';
import { Copy, Check, Clock, Link2, ExternalLink } from 'lucide-react';
import { Modal } from './Modal';
import { formatCountdown } from '../utils/format';

export function ShareModal({ open, onClose, shareData }) {
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState('');

  useEffect(() => {
    if (!open || !shareData?.expiresAt) return;
    setCountdown(formatCountdown(shareData.expiresAt));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(shareData.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, shareData]);

  async function handleCopy() {
    if (!shareData?.shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareData.shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Temporary Share Link Ready"
      description={`Anyone with this link can download "${shareData?.fileName || 'file'}" without logging in.`}
    >
      {shareData && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-navy-50 border border-navy-200/70 px-4 py-3">
            <div className="flex items-center gap-2 text-navy-900 text-sm font-semibold">
              <Clock className="h-4 w-4 text-navy-600" />
              <span>Expires in exactly 10 minutes</span>
            </div>
            <span className={`font-mono text-sm font-bold ${countdown === 'Expired' ? 'text-rose-600' : 'text-navy-700'}`}>
              {countdown}
            </span>
          </div>

          <div>
            <label className="label">Public Download URL</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  readOnly
                  value={shareData.shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="input pl-9 pr-3 font-mono text-xs bg-slate-50"
                />
              </div>
              <button onClick={handleCopy} className="btn-primary shrink-0 px-3.5">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Security: Only the SHA-256 hash of this token is stored in PostgreSQL. After expiry, visiting the link returns <code className="font-mono bg-slate-100 px-1 rounded">HTTP 410 Gone</code>.
          </p>

          <div className="flex justify-between items-center pt-2">
            <a
              href={shareData.shareUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-700 hover:text-navy-900"
            >
              Test download link <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button onClick={onClose} className="btn-secondary py-2">
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
