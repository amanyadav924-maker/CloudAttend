import { useMemo, useState } from 'react';
import { BookOpen, Edit2, Plus, Search, Trash2, Users, UserRound } from 'lucide-react';
import Modal from '../components/Modal.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useData } from '../context/DataContext.jsx';

const configs = {
  students: { label: 'student', icon: Users, fields: [['name', 'Full name'], ['email', 'Email address'], ['rollNo', 'Roll number'], ['department', 'Department'], ['year', 'Year']], columns: [['name', 'Student'], ['rollNo', 'Roll number'], ['department', 'Department'], ['year', 'Year'], ['email', 'Email']] },
  faculty: { label: 'faculty member', icon: UserRound, fields: [['name', 'Full name'], ['email', 'Email address'], ['department', 'Department']], columns: [['name', 'Faculty member'], ['department', 'Department'], ['email', 'Email']] },
  subjects: { label: 'subject', icon: BookOpen, fields: [['name', 'Subject name'], ['code', 'Subject code'], ['facultyId', 'Assigned faculty']], columns: [['name', 'Subject'], ['code', 'Code'], ['facultyName', 'Faculty']] },
};

function toId(value) {
  return `${value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-5)}`;
}

export default function ManagementPage({ type }) {
  const config = configs[type];
  const { [type]: records, faculty, save, remove, loading } = useData();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({});
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const filtered = useMemo(() => records.filter((item) => Object.values(item).some((value) => String(value).toLowerCase().includes(query.toLowerCase()))), [records, query]);

  function openForm(item) {
    setForm(item ? { ...item } : {});
    setDialog(item || {});
    setFeedback('');
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      let payload = { ...form };
      if (type === 'subjects' && payload.facultyId) {
        const selected = faculty.find((item) => item.id === payload.facultyId);
        payload.facultyName = selected?.name || payload.facultyName || '';
      }
      if (!payload.id) payload.id = toId(payload.name);
      await save(type, payload, dialog?.id);
      setDialog(null);
    } catch (error) {
      setFeedback(error.message || `Could not save ${config.label}.`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete ${item.name}? This action cannot be undone.`)) return;
    try {
      await remove(type, item.id);
    } catch (error) {
      setFeedback(error.message || `Could not delete ${config.label}.`);
    }
  }

  const Icon = config.icon;
  return <>
    <section className="panel management-panel">
      <div className="management-toolbar">
        <div className="management-intro"><span className="management-icon"><Icon size={20} /></span><div><strong>{records.length} {type}</strong><small>Manage your campus {type} records</small></div></div>
        <div className="toolbar-actions"><label className="table-search"><Search size={16} /><input placeholder={`Search ${type}...`} value={query} onChange={(event) => setQuery(event.target.value)} /></label><button className="primary-button add-button" onClick={() => openForm(null)}><Plus size={17} />Add {config.label}</button></div>
      </div>
      {feedback && !dialog && <div className="form-error">{feedback}</div>}
      {loading ? <div className="loading-block">Loading records…</div> : filtered.length ? <div className="table-scroll"><table className="data-table management-table">
        <thead><tr>{config.columns.map(([, title]) => <th key={title}>{title.toUpperCase()}</th>)}<th className="actions-heading">ACTIONS</th></tr></thead>
        <tbody>{filtered.map((item) => <tr key={item.id}>
          {config.columns.map(([key], index) => <td key={key}>{index === 0 ? <div className="table-person"><span className="mini-avatar">{item.name?.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><b>{item[key]}</b>{key === 'name' && <small>{item.email || item.code}</small>}</span></div> : item[key] || <span className="muted-cell">—</span>}</td>)}
          <td><div className="row-actions"><button onClick={() => openForm(item)} aria-label={`Edit ${item.name}`}><Edit2 size={15} /></button><button className="delete-action" onClick={() => deleteItem(item)} aria-label={`Delete ${item.name}`}><Trash2 size={15} /></button></div></td>
        </tr>)}</tbody>
      </table></div> : <EmptyState title={`No ${type} found`} text={query ? 'Try another search term.' : `Add your first ${config.label} to get started.`} />}
    </section>
    {dialog && <Modal title={`${dialog.id ? 'Edit' : 'Add'} ${config.label}`} onClose={() => setDialog(null)}>
      <form className="modal-form" onSubmit={submit}>
        {config.fields.map(([key, label]) => <label key={key}>{label}
          {type === 'subjects' && key === 'facultyId'
            ? <select required value={form[key] || ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })}><option value="">Select faculty</option>{faculty.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select>
            : <input required={key !== 'year'} type={key === 'email' ? 'email' : 'text'} placeholder={label} value={form[key] || ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />}
        </label>)}
        {feedback && <div className="form-error">{feedback}</div>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDialog(null)}>Cancel</button><button type="submit" className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </Modal>}
  </>;
}
