import { FileText, Image as ImageIcon, FileType2 } from 'lucide-react';

const TYPE_STYLES = {
  pdf: {
    label: 'PDF',
    bg: 'bg-rose-50 text-rose-700 border-rose-200/70',
    icon: FileText,
  },
  png: {
    label: 'PNG',
    bg: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    icon: ImageIcon,
  },
  jpg: {
    label: 'JPG',
    bg: 'bg-amber-50 text-amber-700 border-amber-200/70',
    icon: ImageIcon,
  },
  docx: {
    label: 'DOCX',
    bg: 'bg-blue-50 text-blue-700 border-blue-200/70',
    icon: FileType2,
  },
};

export function FileTypeBadge({ extension, iconOnly = false }) {
  const ext = String(extension || '').toLowerCase().replace('.', '');
  const style = TYPE_STYLES[ext] || {
    label: ext.toUpperCase() || 'FILE',
    bg: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: FileText,
  };
  const Icon = style.icon;

  if (iconOnly) {
    return (
      <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${style.bg}`}>
        <Icon className="h-5 w-5" />
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold tracking-wide ${style.bg}`}>
      {style.label}
    </span>
  );
}
