import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  Search,
  Download,
  Share2,
  Trash2,
  History,
  Eye,
  ArrowUpDown,
  Loader2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fileApi } from '../services/api';
import { formatBytes, formatRelativeTime, extractErrorMessage } from '../utils/format';
import { QuotaMeter } from '../components/QuotaMeter';
import { FileTypeBadge } from '../components/FileTypeBadge';
import { ShareModal } from '../components/ShareModal';
import { EmptyWorkspace } from '../components/EmptyWorkspace';

const ALLOWED_EXT_LIST = ['.pdf', '.png', '.jpg', '.jpeg', '.docx'];

export function FilesPage() {
  const { activeTenant, activeTenantId, updateTenantQuota } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);

  const [files, setFiles] = useState([]);
  const [quota, setQuota] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortOrder, setSortOrder] = useState('desc');

  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingName, setUploadingName] = useState('');

  const [shareData, setShareData] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadFiles = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fileApi.list({
        tenantId: activeTenantId,
        search: search.trim() || undefined,
        type: typeFilter || undefined,
        sortBy,
        sortOrder,
      });
      setFiles(data.files || []);
      setQuota(data.quota);
      updateTenantQuota(activeTenantId, data.quota);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, search, typeFilter, sortBy, sortOrder, toast, updateTenantQuota]);

  useEffect(() => {
    const timer = setTimeout(loadFiles, 180);
    return () => clearTimeout(timer);
  }, [loadFiles]);

  if (!activeTenant) {
    return <EmptyWorkspace />;
  }

  async function handleFileUpload(file) {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const okExt = ALLOWED_EXT_LIST.some((ext) => lower.endsWith(ext));
    if (!okExt) {
      toast.error('Unsupported file type. Allowed: PDF, PNG, JPG, DOCX.');
      return;
    }

    setUploading(true);
    setUploadingName(file.name);
    setUploadProgress(5);
    try {
      const result = await fileApi.upload(activeTenantId, file, (evt) => {
        if (evt.total) {
          setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      });
      setQuota(result.quota);
      updateTenantQuota(activeTenantId, result.quota);
      if (result.isNewVersion) {
        const prunedMsg =
          result.prunedVersions?.length > 0
            ? ` (auto-pruned oldest v${result.prunedVersions.join(', v')})`
            : '';
        toast.success(`Uploaded new version v${result.version.versionNumber} of "${result.file.name}"${prunedMsg}.`);
      } else {
        toast.success(`"${result.file.name}" uploaded successfully!`);
      }
      await loadFiles();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'File upload failed.'));
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadingName('');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) handleFileUpload(dropped);
  }

  async function handleDownload(file) {
    setBusyId(file.id);
    try {
      const res = await fileApi.download(file.id);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
      toast.success(`Downloading "${file.name}"...`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleShare(file) {
    setBusyId(file.id);
    try {
      const res = await fileApi.share(file.id);
      setShareData(res.share);
      setShareOpen(true);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(file) {
    if (!window.confirm(`Delete "${file.name}" and all ${file.versionCount} stored version(s)? Storage will be reclaimed immediately.`)) {
      return;
    }
    setBusyId(file.id);
    try {
      const res = await fileApi.delete(file.id);
      setQuota(res.quota);
      updateTenantQuota(activeTenantId, res.quota);
      toast.success(`Deleted "${file.name}" — freed ${formatBytes(res.freedBytes)}.`);
      setFiles((prev) => prev.filter((f) => f.id !== file.id));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">File Manager</h1>
          <p className="text-sm text-slate-500">
            Upload, preview, share, and manage club files. Re-uploading an existing filename creates a new version (max 3).
          </p>
        </div>
        <button onClick={loadFiles} className="btn-secondary py-2 text-xs self-start sm:self-auto">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Quota Meter */}
      <QuotaMeter
        usedBytes={quota?.usedBytes ?? activeTenant.usedBytes}
        quotaBytes={quota?.quotaBytes ?? activeTenant.quotaBytes}
      />

      {/* Drag and Drop Uploader */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        className={`card cursor-pointer border-2 border-dashed p-8 text-center transition ${
          dragActive
            ? 'border-navy-600 bg-navy-50/70 scale-[1.01]'
            : 'border-slate-300 hover:border-navy-400 hover:bg-slate-50/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.docx"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files?.[0])}
        />
        <div className="mx-auto mb-3 h-14 w-14 rounded-2xl bg-navy-50 text-navy-700 flex items-center justify-center">
          {uploading ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : (
            <UploadCloud className="h-7 w-7" />
          )}
        </div>
        {uploading ? (
          <div className="max-w-sm mx-auto space-y-2">
            <p className="text-sm font-bold text-navy-900">
              Uploading {uploadingName} ({uploadProgress}%)
            </p>
            <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-navy-600 transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-xs text-slate-500">Validating file signature & streaming to Supabase Storage...</p>
          </div>
        ) : (
          <>
            <p className="text-sm font-bold text-slate-900">
              Drag & drop a file here, or <span className="text-navy-600 underline">browse</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Allowed types: <strong>PDF, PNG, JPG, DOCX</strong> • Strict magic-byte validation • 15 MB tenant quota
            </p>
          </>
        )}
      </div>

      {/* Filters & Search */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files by name..."
            className="input pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input w-auto min-w-[120px]"
          >
            <option value="">All types</option>
            <option value="pdf">PDF</option>
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
            <option value="docx">DOCX</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input w-auto min-w-[140px]"
          >
            <option value="updatedAt">Sort: Recent</option>
            <option value="name">Sort: Name</option>
            <option value="size">Sort: Size</option>
            <option value="downloads">Sort: Downloads</option>
            <option value="type">Sort: Type</option>
          </select>
          <button
            onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
            className="btn-secondary px-3"
            title={`Order: ${sortOrder.toUpperCase()}`}
          >
            <ArrowUpDown className="h-4 w-4" />
            <span className="text-xs uppercase font-bold">{sortOrder}</span>
          </button>
        </div>
      </div>

      {/* File Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-navy-600" />
          </div>
        ) : files.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm font-bold text-slate-700">No matching files found</p>
            <p className="text-xs text-slate-500 mt-1">
              Upload a document above or clear your search filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">File</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Size (All Versions)</th>
                  <th className="py-3.5 px-4">Versions</th>
                  <th className="py-3.5 px-4">Updated</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {files.map((file) => (
                  <tr key={file.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <FileTypeBadge extension={file.extension} iconOnly />
                        <div className="min-w-0">
                          <Link
                            to={`/files/${file.id}/preview`}
                            className="font-semibold text-slate-900 hover:text-navy-700 truncate block max-w-[260px]"
                          >
                            {file.name}
                          </Link>
                          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                            <span>{file.uploaderName || 'Member'}</span>
                            <span>•</span>
                            <span>{file.downloadCount} downloads</span>
                            {file.extension === 'pdf' && file.aiStatus === 'completed' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                <Sparkles className="h-2.5 w-2.5" /> AI
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <FileTypeBadge extension={file.extension} />
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-800">{formatBytes(file.currentSizeBytes)}</p>
                      {file.versionCount > 1 && (
                        <p className="text-[11px] text-slate-400">
                          Total: {formatBytes(file.totalSizeBytes)}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/files/${file.id}/versions`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-navy-50 hover:text-navy-800 px-2.5 py-1 text-xs font-semibold text-slate-700 transition"
                      >
                        <History className="h-3.5 w-3.5" />
                        v{file.latestVersionNumber} ({file.versionCount}/3)
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(file.updatedAt)}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/files/${file.id}/preview`}
                          title="Preview & details"
                          className="rounded-lg p-2 text-slate-500 hover:bg-navy-50 hover:text-navy-700 transition"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => handleDownload(file)}
                          disabled={busyId === file.id}
                          title="Download"
                          className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 transition"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleShare(file)}
                          disabled={busyId === file.id}
                          title="Generate 10-min share link"
                          className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 transition"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(file)}
                          disabled={busyId === file.id}
                          title="Delete file"
                          className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} shareData={shareData} />
    </div>
  );
}
