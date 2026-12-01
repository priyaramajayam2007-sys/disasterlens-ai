import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { SeverityLevel } from '../types/disaster';

interface SeverityIndicatorProps {
  severity: SeverityLevel;
  compact?: boolean;
}

export function SeverityIndicator({ severity, compact = false }: SeverityIndicatorProps) {
  const config: Record<
    SeverityLevel,
    { colorClass: string; Icon: typeof AlertOctagon; label: string }
  > = {
    Critical: {
      colorClass: 'text-red-400',
      Icon: AlertOctagon,
      label: 'Critical',
    },
    High: {
      colorClass: 'text-orange-400',
      Icon: AlertTriangle,
      label: 'High',
    },
    Moderate: {
      colorClass: 'text-amber-400',
      Icon: Info,
      label: 'Moderate',
    },
    Low: {
      colorClass: 'text-emerald-400',
      Icon: CheckCircle2,
      label: 'Low',
    },
  };

  const { colorClass, Icon, label } = config[severity] ?? config.Moderate;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
        compact ? 'text-xs' : 'text-sm'
      } ${colorClass}`}
    >
      <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
