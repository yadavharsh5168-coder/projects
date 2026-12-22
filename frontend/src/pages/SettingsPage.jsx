import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ShieldCheck, Trash2, User, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, tenantApi } from '../services/api';
import { extractErrorMessage } from '../utils/format';

export function SettingsPage() {
  const { user, activeTenant, appConfig, refreshTenants, updateUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [profileName, setProfileName] = useState(user?.name || '');
  const [wsName, setWsName] = useState(activeTenant?.name || '');
  const [wsDept, setWsDept] = useState(activeTenant?.department || '');
  const [wsDesc, setWsDesc] = useState(activeTenant?.description || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingWs, setSavingWs] = useState(false);

  useEffect(() => {
    setProfileName(user?.name || '');
  }, [user]);

  useEffect(() => {
    setWsName(activeTenant?.name || '');
    setWsDept(activeTenant?.department || '');
    setWsDesc(activeTenant?.description || '');
  }, [activeTenant]);

  const isOwner = activeTenant?.role === 'owner';

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authApi.updateMe({ name: profileName.trim() });
      updateUser(res.user);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveWorkspace(e) {
    e.preventDefault();
    if (!activeTenant) return;
    setSavingWs(true);
    try {
      await tenantApi.update(activeTenant.id, {
        name: wsName.trim(),
        department: wsDept.trim(),
        description: wsDesc.trim(),
      });
      await refreshTenants();
      toast.success('Workspace settings saved!');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingWs(false);
    }
  }

  async function handleDeleteWorkspace() {
    if (!activeTenant) return;
    const confirmed = window.prompt(`Type "${activeTenant.name}" to permanently delete this workspace and ALL files:`);
    if (confirmed !== activeTenant.name) {
      if (confirmed !== null) toast.error('Workspace name did not match.');
      return;
    }
    try {
      await tenantApi.delete(activeTenant.id);
      await refreshTenants();
      toast.success('Workspace permanently deleted.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">Workspace Settings</h1>
        <p className="text-sm text-slate-500">Manage your account profile, club metadata, and review fixed platform parameters.</p>
      </div>

      {/* User Profile */}
      <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <User className="h-4 w-4 text-navy-600" />
          <h2 className="text-base font-bold text-slate-900">Your Profile</h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Full Name</label>
            <input
              required
              minLength={2}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">Email Address</label>
            <input disabled value={user?.email || ''} className="input bg-slate-50 text-slate-500 cursor-not-allowed" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={savingProfile} className="btn-primary py-2">
            <Save className="h-4 w-4" /> {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Workspace Details */}
      {activeTenant && (
        <form onSubmit={handleSaveWorkspace} className="card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-navy-600" />
              <h2 className="text-base font-bold text-slate-900">Active Club Workspace</h2>
            </div>
            <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-navy-800">
              {activeTenant.role}
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Workspace Name</label>
              <input
                disabled={!isOwner}
                required
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="input disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
            <div>
              <label className="label">Department</label>
              <input
                disabled={!isOwner}
                value={wsDept}
                onChange={(e) => setWsDept(e.target.value)}
                className="input disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              disabled={!isOwner}
              rows={3}
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              className="input resize-none disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>
          {isOwner && (
            <div className="flex justify-end">
              <button type="submit" disabled={savingWs} className="btn-accent py-2">
                <Save className="h-4 w-4" /> {savingWs ? 'Saving...' : 'Update Workspace'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Fixed Hackathon Parameters */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <ShieldCheck className="h-4 w-4 text-navy-600" />
          <h2 className="text-base font-bold text-slate-900">Fixed System Parameters</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            ['Storage Quota', `${appConfig.tenantStorageQuotaMB} MB / tenant`],
            ['Share Link Expiry', `${appConfig.shareLinkExpiryMinutes} minutes`],
            ['Max File Versions', `${appConfig.maxFileVersions} versions`],
            ['Allowed Types', appConfig.allowedFileTypes.join(', ')],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
              <p className="text-slate-500 font-medium">{k}</p>
              <p className="text-sm font-extrabold text-navy-950 mt-1">{v}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Danger Zone */}
      {isOwner && activeTenant && (
        <div className="card p-6 border-rose-200 bg-rose-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-rose-900">Danger Zone: Delete Workspace</h3>
            <p className="text-xs text-rose-700 mt-0.5">
              Permanently deletes "{activeTenant.name}", all members, logs, and every stored file version in Supabase Storage.
            </p>
          </div>
          <button onClick={handleDeleteWorkspace} className="btn-danger py-2 text-xs shrink-0">
            <Trash2 className="h-4 w-4" /> Delete Workspace
          </button>
        </div>
      )}
    </div>
  );
}
