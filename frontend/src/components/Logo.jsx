import { Cloud } from 'lucide-react';

export function Logo({ light = false, size = 'md' }) {
  const iconBox = size === 'lg' ? 'h-11 w-11 rounded-2xl' : 'h-9 w-9 rounded-xl';
  const iconSize = size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  const textClass = size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} flex items-center justify-center shadow-sm ${
          light
            ? 'bg-white text-navy-900'
            : 'bg-gradient-to-br from-navy-900 to-navy-600 text-white'
        }`}
      >
        <Cloud className={iconSize} strokeWidth={2.2} />
      </div>
      <div className="leading-tight">
        <span className={`${textClass} font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy-950'}`}>
          Campus<span className={light ? 'text-navy-200' : 'text-navy-600'}>Drive</span>
        </span>
        <p className={`text-[10px] font-medium uppercase tracking-widest ${light ? 'text-navy-200/80' : 'text-slate-400'}`}>
          ABES Cloud
        </p>
      </div>
    </div>
  );
}
