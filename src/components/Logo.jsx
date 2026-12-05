import { GraduationCap } from 'lucide-react';

export default function Logo({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span className="brand-icon"><GraduationCap size={20} strokeWidth={2.2} /></span>
      {!compact && <span className="brand-name">cloud<span>attend</span></span>}
    </div>
  );
}
