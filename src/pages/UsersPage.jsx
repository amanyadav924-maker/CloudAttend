import { useMemo, useState } from 'react';
import { Plus, Search, ShieldCheck, Users } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';
import { provisionUser } from '../services/userService.js';

export default function UsersPage() {
  const { user, cloudEnabled } = useAuth();
  const { users, students, faculty, save, remove, refresh, loading } = useData();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student', studentId: '', facultyId: '' });
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => users.filter((item) => (
    `${item.name} ${item.email} ${item.role}`.toLowerCase().includes(query.toLowerCase())
  )), [users, query]);
  const availableStudents = students.filter((student) => !student.userId);
  const availableFaculty = faculty.filter((member) => !member.userId);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      const created = await provisionUser(form);
      setDialog(false);
      setForm({ name: '', email: '', password: '', role: 'student', studentId: '', facultyId: '' });
      await refresh();
      setFeedback(created.emailVerificationSent === false
        ? 'User account created and linked, but the verification email could not be sent. Ask the student to request a new email from the sign-in page.'
        : created.emailVerificationSent
          ? 'User account created and linked successfully. The student must verify their email before signing in.'
          : 'User account created and linked successfully.');
    } catch (cause) {
      setFeedback(cause.message || 'Could not create the user account.');
    } finally {
      setSaving(false);
    }
  }

  async function revokeAccess(account) {
    const confirmed = window.confirm(
      `Remove CloudAttend access for ${account.name}? Their Firebase Authentication account will remain, but they will no longer be able to access the application.`,
    );
    if (!confirmed) return;
    setFeedback('');
    try {
      await remove('users', account.id);
      if (account.studentId) await save('students', { userId: '' }, account.studentId);
      if (account.facultyId) await save('faculty', { userId: '' }, account.facultyId);
    } catch (cause) {
      setFeedback(cause.message || 'Could not remove user access.');
    }
  }

  return <>
    <section className="panel management-panel">
      <div className="management-toolbar">
        <div className="management-intro"><span className="management-icon"><Users size={20} /></span><div><strong>{users.length} user accounts</strong><small>Manage sign-in profiles and campus roles</small></div></div>
        <div className="toolbar-actions">
          <label className="table-search"><Search size={16} /><input placeholder="Search users..." value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <button className="primary-button add-button" disabled={!cloudEnabled || loading} onClick={() => { setFeedback(''); setDialog(true); }}><Plus size={17} />{cloudEnabled ? 'Add user' : 'Firebase required'}</button>
        </div>
      </div>
      {!cloudEnabled && <div className="warning-banner"><span>i</span><div><b>Firebase configuration required</b><p>CloudAttend does not provide demo or local user accounts. Configure Firebase to manage real Email/Password accounts.</p></div></div>}
      {feedback && <div className={`feedback-banner ${feedback.includes('successfully') ? 'success' : 'error'}`}><span>{feedback.includes('successfully') ? '✓' : '!'}</span>{feedback}</div>}
      {loading ? <div className="loading-block">Loading user accounts…</div> : filtered.length ? <div className="table-scroll"><table className="data-table management-table">
        <thead><tr><th>USER</th><th>ROLE</th><th>LINKED RECORD</th>{cloudEnabled && <th className="actions-heading">ACTIONS</th>}</tr></thead>
        <tbody>{filtered.map((account) => {
          const linkedRecord = account.studentId
            ? students.find((student) => student.id === account.studentId)?.name || account.studentId
            : account.facultyId
              ? faculty.find((member) => member.id === account.facultyId)?.name || account.facultyId
              : '—';
          return <tr key={account.id}>
            <td><div className="table-person"><span className="mini-avatar">{account.name?.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><b>{account.name}</b><small>{account.email}</small></span></div></td>
            <td><span className="status-badge present">{account.role}</span></td>
            <td>{linkedRecord}</td>
            {cloudEnabled && <td><div className="row-actions"><button className="delete-action" disabled={account.id === user.uid} title={account.id === user.uid ? 'You cannot revoke your own active account.' : 'Remove CloudAttend access'} aria-label={`Remove access for ${account.name}`} onClick={() => revokeAccess(account)}><ShieldCheck size={15} /></button></div></td>}
          </tr>;
        })}</tbody>
      </table></div> : <EmptyState title={query ? 'No matching users' : 'No user profiles'} text={query ? 'Try another search term.' : 'User profiles will appear here after they are provisioned.'} />}
    </section>

    {dialog && <Modal title="Create user account" onClose={() => !saving && setDialog(false)}>
      <form className="modal-form" onSubmit={submit}>
        <label>Full name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>Email address<input type="email" required autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <label>Temporary password<input type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
        <label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value, studentId: '', facultyId: '' })}><option value="student">Student</option><option value="faculty">Faculty</option><option value="admin">Admin</option></select></label>
        {form.role === 'student' && <label>Student record<select required value={form.studentId} onChange={(event) => setForm({ ...form, studentId: event.target.value })}><option value="">Select student</option>{availableStudents.map((student) => <option key={student.id} value={student.id}>{student.rollNo} · {student.name}</option>)}</select></label>}
        {form.role === 'faculty' && <label>Faculty record<select required value={form.facultyId} onChange={(event) => setForm({ ...form, facultyId: event.target.value })}><option value="">Select faculty member</option>{availableFaculty.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>}
        {form.role === 'admin' && <div className="form-error">Only an existing Admin can create this role. The initial Admin must be provisioned in Firebase Console.</div>}
        {feedback && <div className="form-error">{feedback}</div>}
        <div className="modal-actions"><button type="button" className="secondary-button" disabled={saving} onClick={() => setDialog(false)}>Cancel</button><button type="submit" className="primary-button" disabled={saving || (form.role === 'student' && !availableStudents.length) || (form.role === 'faculty' && !availableFaculty.length)}>{saving ? 'Creating…' : 'Create account'}</button></div>
      </form>
    </Modal>}
  </>;
}
