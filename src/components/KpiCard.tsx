import type { ReactNode } from 'react';

interface KpiCardProps {
  title: string;
  value: string;
  sub: string;
  children?: ReactNode;
}

export function KpiCard({ title, value, sub, children }: KpiCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs text-muted-foreground">{title}</div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="font-mono text-2xl font-semibold tracking-tight text-foreground">{value}</div>
        {children}
      </div>
      <div className="mt-2 text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}
