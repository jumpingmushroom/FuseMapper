import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <header className="h-16 bg-paper flex items-center justify-between px-8 border-b border-hairline">
      <div>
        <h1 className="text-xl font-semibold text-ink leading-none">{title}</h1>
        {subtitle ? <p className="text-xs text-ink-muted mt-1">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}
