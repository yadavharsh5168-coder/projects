import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Share2,
  History,
  Trash2,
  Sparkles,
  Tag,
  Loader2,
  FileType2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { fileApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { formatBytes, formatDateTime, extractErrorMessage } from '../utils/format';
import { FileTypeBadge } from '../components/FileTypeBadge';
import { ShareModal } from '../components/ShareModal';

export function FilePreviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { activeTenantId, updateTenantQuota } = useAuth();

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [shareData, setShareData] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);

  const loadFile = useCallback(async () => {
    setLoading(true);
    try {
      const [{ file: f }, dl] = await Promise.all([
        fileApi.get(id),
        fileApi.download(id, { mode: 'inline' }).catch(() => null),
      ]);
      setFile(f);
      setPreviewUrl(dl?.downloadUrl || null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load file.'));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadFile();
  }, [loadFile]);

  // Poll gently if AI PDF summary is still pending
  useEffect(() => {
    if (!file || file.aiStatus !== 'pending') return;
    const timer = setInterval(async () => {
      try {
        const res = await fileApi.get(id);
        setFile(res.file);
      } catch {
        // ignore
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [file, id]);

  async function handleDownload() {
    try {
      const res = await fileApi.download(id);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  async function handleShare() {
    try {
      const res = await fileApi.share(id);
      setShareData(res.share);
      setShareOpen(true);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  async function handleDelete() {
    if (!file || !window.confirm(`Delete "${file.name}" and all stored versions?`)) return;
    try {
      const res = await fileApi.delete(id);
      if (activeTenantId) updateTenantQuota(activeTenantId, res.quota);
      toast.success(`Deleted "${file.name}" — freed ${formatBytes(res.freedBytes)}.`);
      navigate('/files');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-navy-600" />
      </div>
    );
  }

  if (!file) {
    return (
      <div className="card p-12 text-center">
        <p className="text-base font-bold text-slate-900">File not found or access denied</p>
        <Link to="/files" className="btn-primary mt-4">
          <ArrowLeft className="h-4 w-4" /> Back to File Manager
        </Link>
      </div>
    );
  }

  const isImage = file.extension === 'png' || file.extension === 'jpg';
  const isPdf = file.extension === 'pdf';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <Link to="/files" className="btn-secondary p-2.5 shrink-0" title="Back to files">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-navy-950 truncate">{file.name}</h1>
              <FileTypeBadge extension={file.extension} />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Version v{file.latestVersionNumber} ({file.versionCount}/3 retained) • {formatBytes(file.currentSizeBytes)} • Uploaded by {file.uploaderName || 'Member'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link to={`/files/${file.id}/versions`} className="btn-secondary py-2 text-xs">
            <History className="h-4 w-4" /> Version History
          </Link>
          <button onClick={handleShare} className="btn-secondary py-2 text-xs">
            <Share2 className="h-4 w-4" /> Share (10m)
          </button>
          <button onClick={handleDownload} className="btn-primary py-2 text-xs">
            <Download className="h-4 w-4" /> Download
          </button>
          <button onClick={handleDelete} className="btn-danger py-2 px-3 text-xs" title="Delete file">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Preview Pane */}
        <div className="lg:col-span-2 card overflow-hidden flex flex-col min-h-[480px]">
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-slate-50/70">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Secure Private Preview
            </span>
            {previewUrl && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline"
              >
                Open in tab <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="flex-1 bg-slate-100/70 flex items-center justify-center p-4">
            {isImage && previewUrl ? (
              <img
                src={previewUrl}
                alt={file.name}
                className="max-h-[600px] w-auto rounded-xl shadow-elevated object-contain bg-white"
              />
            ) : isPdf && previewUrl ? (
              <iframe
                src={previewUrl}
                title={file.name}
                className="w-full h-[600px] rounded-xl border border-slate-200 bg-white"
              />
            ) : (
              <div className="text-center max-w-sm p-8">
                <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
                  <FileType2 className="h-8 w-8" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{file.extension.toUpperCase()} Document</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Direct browser preview is available for PDF, PNG, and JPG files. Click download to view this DOCX document securely.
                </p>
                <button onClick={handleDownload} className="btn-primary mt-5">
                  <Download className="h-4 w-4" /> Download File
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Details + AI Insights */}
        <div className="space-y-5">
          {file.extension === 'pdf' && (
            <div className="card p-5 border-indigo-200/70 bg-gradient-to-br from-white to-indigo-50/40">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-indigo-900">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold">AI PDF Intelligence</h3>
                </div>
                {file.aiStatus === 'pending' && (
                  <button onClick={loadFile} className="text-indigo-600 hover:text-indigo-800" title="Refresh status">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  </button>
                )}
              </div>

              {file.aiStatus === 'pending' && (
                <p className="text-xs text-slate-600">
                  Extracting text and generating summary & tags asynchronously...
                </p>
              )}

              {file.aiStatus === 'completed' && (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-slate-700">{file.aiSummary}</p>
                  {file.aiTags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {file.aiTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800"
                        >
                          <Tag className="h-2.5 w-2.5" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                    Provider: {file.aiProvider === 'huggingface' ? 'Hugging Face Inference API' : 'Local Extractive NLP'}
                  </p>
                </div>
              )}

              {file.aiStatus === 'failed' && (
                <p className="text-xs text-rose-600">
                  AI summary could not be generated for this PDF, but normal file access is unaffected.
                </p>
              )}
            </div>
          )}

          <div className="card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">File Metadata</h3>
            <dl className="divide-y divide-slate-100 text-xs">
              {[
                ['File Name', file.name],
                ['Type', file.extension.toUpperCase()],
                ['MIME Type', file.mimeType],
                ['Latest Size', formatBytes(file.currentSizeBytes)],
                ['All Versions Total', formatBytes(file.totalSizeBytes)],
                ['Retained Versions', `${file.versionCount} / 3 max`],
                ['Total Downloads', file.downloadCount],
                ['Uploaded By', file.uploaderName || 'Member'],
                ['Created', formatDateTime(file.createdAt)],
                ['Last Updated', formatDateTime(file.updatedAt)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 py-2.5">
                  <dt className="text-slate-500 font-medium">{k}</dt>
                  <dd className="text-slate-900 font-semibold text-right break-all">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} shareData={shareData} />
    </div>
  );
}
