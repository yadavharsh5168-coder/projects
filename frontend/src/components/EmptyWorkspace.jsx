import { useState } from 'react';
import { Building2, Plus, KeyRound, ShieldCheck, HardDrive, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { tenantApi } from '../services/api';
import { extractErrorMessage } from '../utils/format';

export function EmptyWorkspace() {
  const { refreshTenants, selectTenant } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState('create');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('CSE Department');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await tenantApi.create({ name: name.trim(), department: department.trim(), description: description.trim() });
      await refreshTenants();
      selectTenant(res.tenant.id);
      toast.success(`Created "${res.tenant.name}"! Invite code: ${res.invitation.code}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await tenantApi.join(code.trim());
      await refreshTenants();
      selectTenant(res.tenant.id);
      toast.success(`Joined "${res.tenant.name}"!`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto py-8">
      <div className="text-center mb-8">
        <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-navy-900 text-white flex items-center justify-center shadow-elevated">
          <Building2 className="h-8 w-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
          Set up your first club workspace
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-lg mx-auto">
          Create an isolated cloud drive for your ABES club or department, or join an existing team using an invitation code.
        </p>
      </div>

      <div className="card overflow-hidden">
        <div className="grid grid-cols-2 border-b border-slate-100 bg-slate-50/70">
          <button
            onClick={() => setMode('create')}
            className={`flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition border-b-2 ${
              mode === 'create'
                ? 'border-navy-700 text-navy-900 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Plus className="h-4 w-4" /> Create Workspace
          </button>
          <button
            onClick={() => setMode('join')}
            className={`flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition border-b-2 ${
              mode === 'join'
                ? 'border-navy-700 text-navy-900 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <KeyRound className="h-4 w-4" /> Join with Code
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {mode === 'create' ? (
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Club / Society Name</label>
                  <input
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., GDG ABES Campus"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Department</label>
                  <input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="CSE / IT / ECE / MCA"
                    className="input"
                  />
                </div>
              </div>
              <div>
                <label className="label">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share posters, meeting notes, and hackathon docs securely..."
                  className="input resize-none"
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full py-3">
                {busy ? 'Creating workspace...' : 'Create Private Workspace'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoin} className="space-y-4">
              <div>
                <label className="label">Invitation Code</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="CD-XXXX-XXXX"
                  className="input font-mono uppercase tracking-widest text-center text-base"
                />
              </div>
              <button type="submit" disabled={busy} className="btn-accent w-full py-3">
                {busy ? 'Verifying code...' : 'Join Club Workspace'}
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="mt-6 grid sm:grid-cols-3 gap-4 text-center">
        {[
          { icon: HardDrive, title: '15 MB Private Quota', sub: 'Enforced atomically per club' },
          { icon: Clock, title: '10-Min Share Links', sub: 'Hashed tokens, auto-expire' },
          { icon: ShieldCheck, title: '3-Version History', sub: 'Instant restore & auto-prune' },
        ].map(({ icon: Icon, title, sub }) => (
          <div key={title} className="card p-4 flex flex-col items-center">
            <Icon className="h-5 w-5 text-navy-600 mb-2" />
            <p className="text-xs font-bold text-slate-900">{title}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
