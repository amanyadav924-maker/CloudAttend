import { ClipboardList } from 'lucide-react';

export default function EmptyState({ title = 'Nothing here yet', text = 'Records will appear here once they are added.' }) {
  return <div className="empty-state"><span><ClipboardList size={23} /></span><strong>{title}</strong><p>{text}</p></div>;
}
