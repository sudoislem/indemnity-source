import type { ElementType, ReactNode } from 'react';
import { IconInbox } from '@tabler/icons-react';

interface EmptyStateProps {
  icon?: ElementType;
  title?: string;
  text?: string;
  action?: ReactNode;
  compact?: boolean;
}

export default function EmptyState({ icon: Icon = IconInbox, title = '', text = '', action = null, compact = false }: EmptyStateProps) {
  return (
    <div className={`empty-state ${compact ? 'empty-state-compact' : ''}`} role="status">
      <div className="empty-icon" aria-hidden="true">
        <Icon size={compact ? 22 : 28} stroke={1.4} />
      </div>
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}
