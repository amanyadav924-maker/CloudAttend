import { Bell, ChevronDown, Menu } from 'lucide-react';
import { useState } from 'react';
import Sidebar from './Sidebar.jsx';

const pageTitles = {
  overview: ['Overview', 'Here’s what’s happening across your campus today.'],
  students: ['Students', 'Manage your student directory and academic profiles.'],
  faculty: ['Faculty', 'Manage faculty members and teaching assignments.'],
  users: ['Users', 'Manage sign-in accounts and campus roles.'],
  subjects: ['Subjects', 'Organize your curriculum and subject assignments.'],
  attendance: ['Attendance', 'Take attendance and keep class records up to date.'],
  history: ['Attendance history', 'Review and export attendance records.'],
};

export default function DashboardLayout({ user, active, onNavigate, onLogout, cloudMode, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState(false);
  const [menu, setMenu] = useState(false);
  const [title, subtitle] = pageTitles[active] || pageTitles.overview;

  return (
    <div className="app-shell">
      <Sidebar user={user} active={active} onNavigate={onNavigate} onLogout={onLogout} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main className="main-panel">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="breadcrumbs"><span>Campus</span><span className="crumb-slash">/</span><strong>{title}</strong></div>
          <div className="top-actions">
            {cloudMode
              ? <span className="mode-pill cloud-pill"><i />Cloud connected</span>
              : <span className="mode-pill config-pill"><i />Configuration required</span>}
            <div className="notification-wrap">
              <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice(!notice)}><Bell size={18} /><i /></button>
              {notice && <div className="notification-popover"><strong>You’re all caught up</strong><span>New campus updates will appear here.</span></div>}
            </div>
            <div className="profile-wrap">
              <button className="profile-button" onClick={() => setMenu(!menu)}><span className="avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span className="profile-copy"><b>{user.name}</b><small>{user.role}</small></span><ChevronDown size={15} /></button>
              {menu && <div className="profile-popover"><strong>{user.email}</strong><button onClick={onLogout}>Sign out</button></div>}
            </div>
          </div>
        </header>
        <section className="page-content">
          <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div><div className="today-label">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</div></div>
          {children}
        </section>
      </main>
    </div>
  );
}
