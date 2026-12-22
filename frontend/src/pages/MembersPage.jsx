import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Copy,
  Check,
  Plus,
  Trash2,
  Shield,
  Crown,
  KeyRound,
  Loader2,
  Ban,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { tenantApi } from '../services/api';
import { formatDateTime, getInitials, extractErrorMessage } from '../utils/format';
import { EmptyWorkspace } from '../components/EmptyWorkspace';

export function MembersPage() {
  const { user, activeTenant, activeTenantId, refreshTenants } = useAuth();
  const toast = useToast();

  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);

  const isOwner = activeTenant?.role === 'owner';

  const loadData = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const membersRes = await tenantApi.members(activeTenantId);
      setMembers(membersRes.members || []);
      if (activeTenant?.role === 'owner') {
        const invRes = await tenantApi.invitations(activeTenantId);
        setInvitations(invRes.invitations || []);
      } else {
        setInvitations([]);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, activeTenant?.role, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!activeTenant) {
    return <EmptyWorkspace />;
  }

  async function handleCopy(code) {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Copied invite code ${code}`);
    setTimeout(() => setCopiedCode(''), 1800);
  }

  async function handleCreateInvite() {
    setCreatingInvite(true);
    try {
      const res = await tenantApi.createInvitation(activeTenantId, { expiresInDays: 30 });
      toast.success(`New invite code generated: ${res.invitation.code}`);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleRevokeInvite(inviteId) {
    try {
      await tenantApi.revokeInvitation(activeTenantId, inviteId);
      toast.success('Invitation code revoked.');
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  async function handleRemoveMember(member) {
    const isSelf = member.id === user?.id;
    const msg = isSelf
      ? `Leave "${activeTenant.name}"?`
      : `Remove ${member.name} from "${activeTenant.name}"?`;
    if (!window.confirm(msg)) return;
    try {
      await tenantApi.removeMember(activeTenantId, member.id);
      toast.success(isSelf ? 'You left the workspace.' : `${member.name} removed.`);
      if (isSelf) await refreshTenants();
      else await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  async function handleToggleRole(member) {
    const nextRole = member.role === 'owner' ? 'member' : 'owner';
    try {
      await tenantApi.updateMemberRole(activeTenantId, member.id, nextRole);
      toast.success(`Updated ${member.name}'s role to ${nextRole}.`);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">Members Management</h1>
          <p className="text-sm text-slate-500">
            Manage Owner & Member permissions and invite classmates to <strong>{activeTenant.name}</strong>.
          </p>
        </div>
        {isOwner && (
          <button onClick={handleCreateInvite} disabled={creatingInvite} className="btn-primary py-2 text-xs self-start">
            <Plus className="h-4 w-4" /> {creatingInvite ? 'Generating...' : 'Generate Invite Code'}
          </button>
        )}
      </div>

      {/* Invite Codes (Owner Only) */}
      {isOwner && (
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-navy-600" />
            <h2 className="text-base font-bold text-slate-900">Invitation Codes</h2>
          </div>

          {invitations.length === 0 ? (
            <p className="text-xs text-slate-500">No invitation codes created yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {invitations.map((inv) => {
                const isExpired = inv.expiresAt && new Date(inv.expiresAt).getTime() <= Date.now();
                const usable = inv.isActive && !isExpired;
                return (
                  <div
                    key={inv.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      usable ? 'border-navy-200 bg-navy-50/40' : 'border-slate-200 bg-slate-50 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-extrabold text-navy-950 tracking-wider">
                        {inv.code}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          usable ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {usable ? 'Active' : inv.isActive ? 'Expired' : 'Revoked'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Used {inv.usesCount} time(s) • Expires {inv.expiresAt ? formatDateTime(inv.expiresAt) : 'Never'}
                    </p>
                    <div className="flex items-center gap-2">
                      {usable && (
                        <>
                          <button
                            onClick={() => handleCopy(inv.code)}
                            className="btn-secondary flex-1 py-1.5 px-2.5 text-xs"
                          >
                            {copiedCode === inv.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedCode === inv.code ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            onClick={() => handleRevokeInvite(inv.id)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Revoke code"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Members Table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Users className="h-4 w-4 text-navy-600" />
          <h2 className="text-base font-bold text-slate-900">Workspace Members ({members.length})</h2>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-navy-600" />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((m) => {
              const isPrimaryOwner = m.id === activeTenant.ownerId;
              const isSelf = m.id === user?.id;
              return (
                <div key={m.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="h-10 w-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: m.avatarColor || '#1d36d8' }}
                    >
                      {getInitials(m.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {m.name} {isSelf && <span className="text-xs font-medium text-slate-400">(You)</span>}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            m.role === 'owner'
                              ? 'bg-navy-100 text-navy-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {m.role === 'owner' ? <Crown className="h-2.5 w-2.5" /> : <Shield className="h-2.5 w-2.5" />}
                          {m.role}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {m.email} • {m.uploadedFiles} file(s) uploaded • Joined {formatDateTime(m.joinedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isOwner && !isPrimaryOwner && (
                      <button
                        onClick={() => handleToggleRole(m)}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        {m.role === 'owner' ? 'Set Member' : 'Make Owner'}
                      </button>
                    )}
                    {!isPrimaryOwner && (isOwner || isSelf) && (
                      <button
                        onClick={() => handleRemoveMember(m)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {isSelf ? 'Leave' : 'Remove'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
