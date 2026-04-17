import { Link } from 'react-router-dom';
import { ChevronRight, ArrowLeft } from 'lucide-react';

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

interface BreadcrumbProps {
  segments: BreadcrumbSegment[];
  onBack?: () => void;
}

export function Breadcrumb({ segments, onBack }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="mono text-sm text-ink-muted flex items-center gap-2">
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Back" className="p-1 hover:text-ink focus-ring rounded">
          <ArrowLeft size={16} />
        </button>
      ) : null}
      {segments.map((seg, i) => (
        <span key={`${seg.label}-${i}`} className="flex items-center gap-2">
          {seg.to ? (
            <Link to={seg.to} className="hover:text-ink underline-offset-2 hover:underline">
              {seg.label}
            </Link>
          ) : (
            <span className="text-ink">{seg.label}</span>
          )}
          {i < segments.length - 1 ? <ChevronRight size={12} className="text-slate-400" aria-hidden /> : null}
        </span>
      ))}
    </nav>
  );
}
