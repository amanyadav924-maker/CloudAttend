import { BarChart3, BookOpen, ClipboardCheck, LayoutDashboard, LogOut, ShieldCheck, Users, UserRound, X } from 'lucide-react';
import Logo from './Logo.jsx';

const navByRole = {
  admin: [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'students', label: 'Students', icon: Users },
    { key: 'faculty', label: 'Faculty', icon: UserRound },
    { key: 'users', label: 'Users', icon: ShieldCheck },
    { key: 'subjects', label: 'Subjects', icon: BookOpen },
    { key: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  ],
  faculty: [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'attendance', label: 'Take attendance', icon: ClipboardCheck },
    { key: 'history', label: 'Attendance history', icon: BarChart3 },
  ],
  student: [
    { key: 'overview', label: 'My overview', icon: LayoutDashboard },
    { key: 'history', label: 'Attendance history', icon: ClipboardCheck },
  ],
};

export default function Sidebar({ user, active, onNavigate, onLogout, open, onClose }) {
  return (
    <>
      {open && <button className="mobile-scrim" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top"><Logo /><button className="icon-button mobile-close" onClick={onClose} aria-label="Close navigation"><X size={19} /></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav">
          {navByRole[user.role]?.map(({ key, label, icon: Icon }) => (
            <button key={key} className={`nav-item ${active === key ? 'active' : ''}`} onClick={() => { onNavigate(key); onClose(); }}>
              <Icon size={18} /><span>{label}</span>{key === 'attendance' && user.role === 'admin' && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon">?</span><div><strong>Need a hand?</strong><small>Check the quick guide</small></div></div>
          <button className="logout-button" onClick={onLogout}><LogOut size={17} />Sign out</button>
          <div className="sidebar-foot">CLOUDATTEND <span>v1.0.0</span></div>
        </div>
      </aside>
    </>
  );
}
