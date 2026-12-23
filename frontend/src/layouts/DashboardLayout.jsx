import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  Share2,
  Users,
  Activity,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
  KeyRound,
  ChevronDown,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { tenantApi } from '../services/api';
import { extractErrorMessage, getInitials } from '../utils/format';
import { Logo } from '../components/Logo';
import { QuotaMeter } from '../components/QuotaMeter';
import { Modal } from '../components/Modal';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/files', label: 'File Manager', icon: FolderOpen },
  { to: '/shared', label: 'Shared Links', icon: Share2 },
  { to: '/members', label: 'Members', icon: Users },
  { to: '/activity', label: 'Activity Logs', icon: Activity },
  { to: '/analytics', label: 'Storage Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Workspace Settings', icon: Settings },
];

export function DashboardLayout({ children }) {
  const { user, tenants, activeTenant, selectTenant, refreshTenants, isDemoMode } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const [wsName, setWsName] = useState('');
  const [wsDept, setWsDept] = useState('CSE Department');
  const [wsDesc, setWsDesc] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleCreateWorkspace(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await tenantApi.create({
        name: wsName.trim(),
        department: wsDept.trim() || 'ABES Engineering College',
        description: wsDesc.trim(),
      });
      await refreshTenants();
      selectTenant(data.tenant.id);
      toast.success(`Workspace "${data.tenant.name}" created! Invite code: ${data.invitation.code}`);
      setCreateOpen(false);
      setWsName('');
      setWsDesc('');
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinWorkspace(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await tenantApi.join(inviteCode.trim());
      await refreshTenants();
      selectTenant(data.tenant.id);
      toast.success(
        data.alreadyMember
          ? `Already a member of "${data.tenant.name}".`
          : `Joined "${data.tenant.name}" successfully!`
      );
      setJoinOpen(false);
      setInviteCode('');
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function handleGoHome() {
    window.location.href = '/';
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-white">
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
        <Logo light />
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-navy-200 hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Workspace Switcher */}
      <div className="px-4 pt-4 relative">
        <button
          onClick={() => setSwitcherOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3.5 py-2.5 text-left transition"
        >
          <div className="min-w-0 flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-navy-600/80 flex items-center justify-center shrink-0">
              <Building2 className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {activeTenant ? activeTenant.name : 'No Workspace'}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-navy-200 font-semibold">
                {activeTenant ? activeTenant.role : 'Create or Join'}
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 text-navy-200 shrink-0" />
        </button>

        {switcherOpen && (
          <div className="mt-2 rounded-xl bg-white text-slate-900 shadow-elevated border border-slate-200 p-1.5 absolute left-4 right-4 z-30 animate-slide-up">
            <div className="max-h-48 overflow-y-auto">
              {tenants.length === 0 ? (
                <p className="px-3 py-2 text-xs text-slate-500">No workspaces yet</p>
              ) : (
                tenants.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      selectTenant(t.id);
                      setSwitcherOpen(false);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                      t.id === activeTenant?.id
                        ? 'bg-navy-50 text-navy-800 font-semibold'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="truncate">{t.name}</span>
                    <span className="ml-2 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase font-bold text-slate-500">
                      {t.role}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-slate-100 grid grid-cols-2 gap-1">
              <button
                onClick={() => {
                  setSwitcherOpen(false);
                  setCreateOpen(true);
                }}
                className="flex items-center justify-center gap-1 rounded-lg bg-navy-900 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="h-3.5 w-3.5" /> New Club
              </button>
              <button
                onClick={() => {
                  setSwitcherOpen(false);
                  setJoinOpen(true);
                }}
                className="flex items-center justify-center gap-1 rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
              >
                <KeyRound className="h-3.5 w-3.5" /> Join
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-navy-600 text-white shadow-sm'
                  : 'text-navy-100/80 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-4 space-y-3 border-t border-white/10">
        {activeTenant && (
          <QuotaMeter
            compact
            usedBytes={activeTenant.usedBytes}
            quotaBytes={activeTenant.quotaBytes}
          />
        )}

        <div className="flex items-center gap-3 px-1">
          <div
            className="h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 border border-white/20"
            style={{ backgroundColor: user?.avatarColor || '#2547ea' }}
          >
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{user?.name || 'Demo Evaluator'}</p>
            <p className="text-[11px] text-navy-200 truncate">
              {isDemoMode ? 'Public Demo Mode' : user?.email}
            </p>
          </div>
          <button
            onClick={handleGoHome}
            title="Back to Landing Page"
            className="rounded-lg p-2 text-navy-200 hover:bg-white/10 hover:text-white transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f7fc]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-navy-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy-950 truncate">
                {activeTenant ? activeTenant.name : 'Welcome to CampusDrive'}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {activeTenant
                  ? `${activeTenant.department} • Private Club Workspace`
                  : 'Create or join a club workspace to get started'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isDemoMode && (
              <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                Demo Mode • No Login Required
              </span>
            )}
            <button onClick={() => setJoinOpen(true)} className="btn-secondary hidden sm:inline-flex py-2 px-3 text-xs">
              <KeyRound className="h-3.5 w-3.5" /> Join Club
            </button>
            <button onClick={() => setCreateOpen(true)} className="btn-primary py-2 px-3 text-xs">
              <Plus className="h-3.5 w-3.5" /> New Workspace
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>

      {/* Create Workspace Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Club Workspace"
        description="Every workspace gets a private 15 MB cloud vault and a unique invite code."
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div>
            <label className="label">Club / Department Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="e.g., Robotics & AI Club"
              className="input"
            />
          </div>
          <div>
            <label className="label">Department</label>
            <input
              type="text"
              value={wsDept}
              onChange={(e) => setWsDept(e.target.value)}
              placeholder="e.g., CSE / ECE / IT"
              className="input"
            />
          </div>
          <div>
            <label className="label">Description (optional)</label>
            <textarea
              rows={3}
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="What files will your club manage here?"
              className="input resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Creating...' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Join Workspace Modal */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join Club Workspace"
        description="Enter the unique invitation code shared by your club owner."
      >
        <form onSubmit={handleJoinWorkspace} className="space-y-4">
          <div>
            <label className="label">Invitation Code</label>
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="e.g., CD-AB12-CD34"
              className="input font-mono uppercase tracking-wider"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setJoinOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-accent">
              {submitting ? 'Joining...' : 'Join Workspace'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
