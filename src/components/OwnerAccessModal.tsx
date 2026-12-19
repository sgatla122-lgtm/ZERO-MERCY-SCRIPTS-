import {
  Check,
  Crown,
  Database,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Megaphone,
  Power,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type {
  AnnouncementEntry,
  ExecutorEntry,
  ScriptEntry,
  SiteSettings,
  SyncLogEntry,
  UserProfile,
} from '../types';

interface OwnerOverviewData {
  analytics: {
    totalScripts: number;
    approvedScripts: number;
    pendingScripts: number;
    totalViews: number;
    totalLikes: number;
    totalUsers: number;
    totalExecutors: number;
    totalGames: number;
    liveClients: number;
  };
  pendingQueue: ScriptEntry[];
  recentScripts: ScriptEntry[];
  executors: ExecutorEntry[];
  users: UserProfile[];
  announcements: AnnouncementEntry[];
  syncLogs: SyncLogEntry[];
  settings: SiteSettings;
}

interface OwnerAccessModalProps {
  isOpen: boolean;
  ownerToken: string | null;
  onUnlock: (token: string) => void;
  onLock: () => void;
  onClose: () => void;
  onSettingsChanged: (settings: SiteSettings) => void;
}

type OwnerTab = 'controls' | 'broadcast' | 'scripts' | 'executors' | 'security';

export function OwnerAccessModal({
  isOpen,
  ownerToken,
  onUnlock,
  onLock,
  onClose,
  onSettingsChanged,
}: OwnerAccessModalProps) {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<OwnerTab>('controls');
  const [overview, setOverview] = useState<OwnerOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Messaging & Broadcast form state
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastColor, setBroadcastColor] = useState<'purple' | 'gold' | 'crimson' | 'emerald'>('gold');
  const [maintenanceBanner, setMaintenanceBanner] = useState('');
  const [privateMsg, setPrivateMsg] = useState('');
  const [aiPausedMsg, setAiPausedMsg] = useState('');
  const [siteTagline, setSiteTagline] = useState('');
  const [libraryTarget, setLibraryTarget] = useState('1000000');

  // Announcement creator
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  // Scripts search
  const [scriptQuery, setScriptQuery] = useState('');
  const [scriptResults, setScriptResults] = useState<ScriptEntry[]>([]);

  // Password change
  const [newOwnerPass, setNewOwnerPass] = useState('');
  const [confirmOwnerPass, setConfirmOwnerPass] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);

  const showNotice = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken || ''}`,
    }),
    [ownerToken]
  );

  const loadOverview = useCallback(async () => {
    if (!ownerToken) return;
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/owner/overview', {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onLock();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as OwnerOverviewData;
      setOverview(data);
      setScriptResults(data.recentScripts);
      setBroadcastText(data.settings.globalBroadcast || '');
      setBroadcastColor(data.settings.globalBroadcastColor || 'gold');
      setMaintenanceBanner(data.settings.maintenanceBanner || '');
      setPrivateMsg(
        data.settings.privateAccessMessage ||
          'This portal is currently set to Private Mode. Authorized members and owners only.'
      );
      setAiPausedMsg(
        data.settings.aiDisabledMessage ||
          'ZM AI has been temporarily paused by the ZERO MERCY Owner.'
      );
      setSiteTagline(
        data.settings.siteTagline || 'EXPLORE THE MILLIONS OF SCRIPTS LIBRARY HERE!'
      );
      setLibraryTarget(String(data.settings.libraryTargetCount || 1000000));
    } catch {
      showNotice('err', 'Failed to load Owner Command Center data.');
    } finally {
      setLoadingOverview(false);
    }
  }, [ownerToken, onLock, showNotice]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    if (ownerToken) {
      void loadOverview();
    }
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, ownerToken, loadOverview, onClose]);

  if (!isOpen) return null;

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!password.trim()) {
      setAuthError('Enter the owner access password.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Access Denied — Incorrect owner password.');
        setPassword('');
        return;
      }
      setPassword('');
      onUnlock(data.token);
    } catch {
      setAuthError('Unable to reach server for verification.');
    } finally {
      setAuthLoading(false);
    }
  };

  const updateSettings = async (patch: Partial<SiteSettings>, keyLabel: string) => {
    if (!ownerToken) return;
    setBusyKey(keyLabel);
    try {
      const res = await fetch('/api/owner/settings', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { settings?: SiteSettings; error?: string };
      if (!res.ok || !data.settings) {
        showNotice('err', data.error || 'Update failed.');
        return;
      }
      setOverview((prev) => (prev ? { ...prev, settings: data.settings! } : prev));
      onSettingsChanged(data.settings);
      showNotice('ok', 'Live site setting updated for all users.');
    } catch {
      showNotice('err', 'Network error updating settings.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePushBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (!ownerToken) return;
    setBusyKey('broadcast');
    try {
      const res = await fetch('/api/owner/broadcast', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ message: broadcastText, color: broadcastColor }),
      });
      const data = (await res.json()) as { settings?: SiteSettings; error?: string };
      if (!res.ok || !data.settings) {
        showNotice('err', data.error || 'Failed to send broadcast.');
        return;
      }
      setOverview((prev) => (prev ? { ...prev, settings: data.settings! } : prev));
      onSettingsChanged(data.settings);
      showNotice('ok', broadcastText.trim() ? 'Global broadcast sent live!' : 'Global broadcast cleared.');
    } catch {
      showNotice('err', 'Network error.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveMessages = async () => {
    await updateSettings(
      {
        maintenanceBanner,
        privateAccessMessage: privateMsg,
        aiDisabledMessage: aiPausedMsg,
        siteTagline,
        libraryTargetCount: Number(libraryTarget) || 1000000,
      },
      'messages'
    );
  };

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setBusyKey('ann');
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ title: annTitle, message: annBody }),
      });
      const data = (await res.json()) as { announcements?: AnnouncementEntry[]; error?: string };
      if (!res.ok) {
        showNotice('err', data.error || 'Failed to publish announcement.');
        return;
      }
      setAnnTitle('');
      setAnnBody('');
      if (data.announcements) {
        setOverview((prev) => (prev ? { ...prev, announcements: data.announcements! } : prev));
      }
      showNotice('ok', 'Announcement published live.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    const res = await fetch(`/api/owner/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken || ''}` },
    });
    if (res.ok) {
      const data = (await res.json()) as { announcements?: AnnouncementEntry[] };
      setOverview((prev) => (prev ? { ...prev, announcements: data.announcements || [] } : prev));
      showNotice('ok', 'Announcement removed.');
    }
  };

  const handleSearchScripts = async (e?: FormEvent) => {
    e?.preventDefault();
    const res = await fetch(
      `/api/owner/scripts?q=${encodeURIComponent(scriptQuery.trim())}`,
      { headers: { Authorization: `Bearer ${ownerToken || ''}` } }
    );
    if (res.ok) {
      const data = (await res.json()) as { items: ScriptEntry[] };
      setScriptResults(data.items || []);
    }
  };

  const handleToggleScript = async (
    id: string,
    patch: { verified?: boolean; status?: 'approved' | 'pending' }
  ) => {
    const res = await fetch(`/api/admin/scripts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = (await res.json()) as { script: ScriptEntry };
      setScriptResults((prev) => prev.map((s) => (s.id === id ? data.script : s)));
      showNotice('ok', 'Script updated.');
    }
  };

  const handleDeleteScript = async (id: string) => {
    const res = await fetch(`/api/admin/scripts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken || ''}` },
    });
    if (res.ok) {
      setScriptResults((prev) => prev.filter((s) => s.id !== id));
      showNotice('ok', 'Script permanently deleted.');
    }
  };

  const handleDeduplicate = async () => {
    setBusyKey('dedup');
    try {
      const res = await fetch('/api/admin/deduplicate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken || ''}` },
      });
      const data = (await res.json()) as { removed?: number; remaining?: number };
      if (res.ok) {
        showNotice('ok', `Removed ${data.removed ?? 0} duplicates (${data.remaining?.toLocaleString()} left).`);
        void loadOverview();
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSyncNow = async () => {
    setBusyKey('sync');
    try {
      const res = await fetch('/api/owner/sync-now', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken || ''}` },
      });
      const data = (await res.json()) as { totalImported?: number; error?: string };
      if (!res.ok) {
        showNotice('err', data.error || 'Sync failed.');
        return;
      }
      showNotice('ok', `Synced +${data.totalImported ?? 0} new original scripts.`);
      void loadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateExecutor = async (
    exec: ExecutorEntry,
    patch: Partial<Pick<ExecutorEntry, 'status' | 'latestVersion' | 'officialDownloadUrl'>>
  ) => {
    const res = await fetch(`/api/admin/executors/${encodeURIComponent(exec.id)}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = (await res.json()) as { executor: ExecutorEntry };
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              executors: prev.executors.map((e) => (e.id === exec.id ? data.executor : e)),
            }
          : prev
      );
      showNotice('ok', `${exec.name} updated.`);
    }
  };

  const handleDeleteUser = async (id: string) => {
    const res = await fetch(`/api/owner/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken || ''}` },
    });
    if (res.ok) {
      setOverview((prev) =>
        prev ? { ...prev, users: prev.users.filter((u) => u.id !== id) } : prev
      );
      showNotice('ok', 'Member account removed.');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newOwnerPass.trim().length < 6) {
      showNotice('err', 'Password must be at least 6 characters.');
      return;
    }
    if (newOwnerPass !== confirmOwnerPass) {
      showNotice('err', 'Passwords do not match.');
      return;
    }
    setBusyKey('pw');
    try {
      const res = await fetch('/api/owner/password', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ newPassword: newOwnerPass }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showNotice('err', data.error || 'Could not update password.');
        return;
      }
      setNewOwnerPass('');
      setConfirmOwnerPass('');
      showNotice('ok', 'Owner Access password updated securely.');
    } finally {
      setBusyKey(null);
    }
  };

  // ======================================================
  // VIEW 1: LOCKED OWNER PASSWORD GATE (Majestic Gold)
  // ======================================================
  if (!ownerToken) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-gate-title"
        className="fixed inset-0 z-[90] flex h-screen w-screen flex-col items-center justify-center overflow-y-auto bg-[#050308] p-4 text-purple-50"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,87,0.22),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(147,51,234,0.3),transparent_60%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(rgba(212,175,87,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(212,175,87,0.25) 1px, transparent 1px)',
            backgroundSize: '52px 52px',
          }}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Owner Access"
          className="fixed top-4 right-4 z-20 inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#D4AF57]/45 bg-[#161006]/90 px-4 text-xs font-bold text-[#F3D27A] hover:bg-[#241A09] cursor-pointer"
        >
          <X className="h-4 w-4" />
          <span>Close</span>
        </button>

        <div className="zm-3d-elevate relative z-10 w-full max-w-md rounded-3xl border border-[#D4AF57]/55 bg-[#0D0814]/95 p-7 shadow-[0_30px_90px_-15px_rgba(212,175,87,0.35)] sm:p-9">
          <div className="text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F3D27A]/70 bg-gradient-to-br from-[#D4AF57] via-[#F3D27A] to-[#8C6A1C] shadow-[0_12px_32px_rgba(212,175,87,0.45)]">
              <Crown className="h-8 w-8 text-[#0A0602]" />
            </span>
            <p className="mt-4 font-mono text-[11px] font-semibold tracking-[0.32em] text-[#F3D27A] uppercase">
              Restricted Sovereign Vault
            </p>
            <h2
              id="owner-gate-title"
              className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white"
            >
              OWNER ACCESS
            </h2>
            <p className="mt-2 text-xs text-purple-200/75">
              Enter the Owner Access password to unlock master control over the entire ZERO MERCY platform.
            </p>
          </div>

          <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="owner-pass-input"
                className="block text-xs font-semibold tracking-wider text-[#F3D27A] uppercase"
              >
                Owner Password
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#D4AF57]" />
                <input
                  id="owner-pass-input"
                  type={showPass ? 'text' : 'password'}
                  autoFocus
                  autoComplete="off"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setAuthError('');
                  }}
                  placeholder="Enter owner password"
                  className="h-12 w-full rounded-xl border border-[#D4AF57]/45 bg-[#06030A] pr-11 pl-10 font-mono text-sm text-white placeholder:text-purple-300/40 focus:border-[#F3D27A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'View password'}
                  className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#F3D27A]/80 hover:bg-[#D4AF57]/20 cursor-pointer"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/60 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="zm-bevel-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#B8902D] via-[#F3D27A] to-[#B8902D] text-sm font-extrabold tracking-wide text-[#0A0602] shadow-[0_12px_30px_-6px_rgba(212,175,87,0.6)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              <Unlock className="h-4 w-4" />
              <span>{authLoading ? 'Verifying...' : 'Unlock Owner Access'}</span>
            </button>
          </form>

          <p className="mt-5 text-center font-mono text-[10px] tracking-[0.2em] text-purple-300/50 uppercase">
            Incorrect password entries are denied server-side
          </p>
        </div>
      </div>
    );
  }

  // ======================================================
  // VIEW 2: UNLOCKED FULL-SCREEN OWNER COMMAND CENTER
  // ======================================================
  const s = overview?.settings;
  const masterToggles: Array<{
    key: keyof SiteSettings;
    label: string;
    desc: string;
    active: boolean;
    dangerWhenOn?: boolean;
    icon: typeof Power;
    onLabel: string;
    offLabel: string;
  }> = [
    {
      key: 'websiteStopped',
      label: 'Stop Website',
      desc: 'Locks the entire site with a full-screen Maintenance Lockdown for all visitors.',
      active: Boolean(s?.websiteStopped),
      dangerWhenOn: true,
      icon: Power,
      onLabel: 'STOPPED',
      offLabel: 'ONLINE',
    },
    {
      key: 'websitePrivate',
      label: 'Private Website',
      desc: 'Restricts the entire website to signed-in members and Owners only.',
      active: Boolean(s?.websitePrivate),
      dangerWhenOn: true,
      icon: Lock,
      onLabel: 'PRIVATE',
      offLabel: 'PUBLIC',
    },
    {
      key: 'aiDisabled',
      label: 'Stop ZM AI for All',
      desc: 'Immediately pauses ZM AI on both the UI and backend server for every user.',
      active: Boolean(s?.aiDisabled),
      dangerWhenOn: true,
      icon: Sparkles,
      onLabel: 'AI PAUSED',
      offLabel: 'AI LIVE',
    },
    {
      key: 'readOnlyMode',
      label: 'Read-Only Mode',
      desc: 'Stops likes, bookmarks, and uploads while keeping browsing open.',
      active: Boolean(s?.readOnlyMode),
      dangerWhenOn: true,
      icon: Shield,
      onLabel: 'READ-ONLY',
      offLabel: 'NORMAL',
    },
    {
      key: 'registrationsDisabled',
      label: 'Pause Sign-Ups',
      desc: 'Temporarily blocks new user account registrations.',
      active: Boolean(s?.registrationsDisabled),
      dangerWhenOn: true,
      icon: Users,
      onLabel: 'LOCKED',
      offLabel: 'OPEN',
    },
    {
      key: 'allowCommunityUploads',
      label: 'Community Uploads',
      desc: 'Allow or freeze user-submitted scripts.',
      active: s?.allowCommunityUploads !== false,
      dangerWhenOn: false,
      icon: Globe,
      onLabel: 'ALLOWED',
      offLabel: 'FROZEN',
    },
    {
      key: 'autoSyncEnabled',
      label: 'Auto-Sync Indexer',
      desc: 'Automatic background indexing toward your script target.',
      active: Boolean(s?.autoSyncEnabled),
      dangerWhenOn: false,
      icon: RefreshCw,
      onLabel: 'SYNCING',
      offLabel: 'PAUSED',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[90] flex h-screen w-screen flex-col overflow-hidden bg-[#06030C] text-purple-50"
    >
      {/* Top Sovereign Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#D4AF57]/35 bg-[#0C0714] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D4AF57] to-[#8C6A1C] shadow">
            <Crown className="h-5 w-5 text-[#0A0602]" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-extrabold tracking-widest text-[#F3D27A] uppercase sm:text-base">
              ZERO MERCY · Owner Command Center
            </h2>
            <p className="hidden truncate font-mono text-[10px] text-purple-300/70 sm:block">
              Full Sovereign Control · Real-Time Sync Across All Visitors
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onLock}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/60 px-3 text-xs font-bold text-rose-200 hover:bg-rose-900 cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Lock Vault</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D4AF57]/45 bg-[#1B1206] px-3.5 text-xs font-bold text-[#F3D27A] hover:bg-[#2A1C09] cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Notice Toast */}
      {toast && (
        <div
          className={`flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold ${
            toast.kind === 'ok'
              ? 'bg-emerald-900/90 text-emerald-100'
              : 'bg-rose-900/90 text-rose-100'
          }`}
        >
          {toast.kind === 'ok' ? <Check className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-purple-500/25 bg-[#090412] px-4 py-2.5 sm:px-6">
        {(
          [
            { id: 'controls', label: 'Master Controls', icon: Power },
            { id: 'broadcast', label: 'Broadcast & Messages', icon: Megaphone },
            { id: 'scripts', label: 'Scripts Vault', icon: Database },
            { id: 'executors', label: 'Executors', icon: Terminal },
            { id: 'security', label: 'Members & Password', icon: KeyRound },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-gradient-to-r from-[#B8902D] to-[#F3D27A] text-[#0A0602]'
                  : 'border border-purple-500/25 bg-[#120A22] text-purple-200 hover:border-[#D4AF57]/50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Scrollable Area */}
      <div className="flex-1 overflow-y-auto p-4 pb-16 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Analytics Strip */}
          {overview && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[
                { label: 'Total Scripts', val: overview.analytics.totalScripts.toLocaleString() },
                { label: 'Total Views', val: overview.analytics.totalViews.toLocaleString() },
                { label: 'Registered Members', val: overview.analytics.totalUsers.toLocaleString() },
                { label: 'Executors', val: String(overview.analytics.totalExecutors) },
                { label: 'Live Connected', val: String(overview.analytics.liveClients) },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#D4AF57]/25 bg-[#11081F] p-3.5"
                >
                  <p className="font-mono text-[10px] tracking-wider text-purple-300/75 uppercase">
                    {stat.label}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#F3D27A]">{stat.val}</p>
                </div>
              ))}
            </div>
          )}

          {loadingOverview && !overview ? (
            <div className="py-16 text-center text-sm text-purple-300">Loading command center...</div>
          ) : null}

          {/* TAB 1: MASTER POWER CONTROLS */}
          {tab === 'controls' && s && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {masterToggles.map((ctrl) => {
                  const Icon = ctrl.icon;
                  const isAlert = ctrl.dangerWhenOn ? ctrl.active : !ctrl.active;
                  return (
                    <div
                      key={ctrl.key}
                      className={`zm-3d-elevate flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                        isAlert
                          ? 'border-rose-500/60 bg-[#230916]'
                          : 'border-emerald-500/35 bg-[#0D161A]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                              isAlert
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase ${
                              isAlert
                                ? 'bg-rose-600/30 text-rose-200'
                                : 'bg-emerald-600/30 text-emerald-200'
                            }`}
                          >
                            {ctrl.active ? ctrl.onLabel : ctrl.offLabel}
                          </span>
                        </div>
                        <h3 className="mt-3 font-display text-base font-bold text-white">
                          {ctrl.label}
                        </h3>
                        <p className="mt-1 text-xs text-purple-200/75">{ctrl.desc}</p>
                      </div>

                      <button
                        type="button"
                        disabled={busyKey === ctrl.key}
                        onClick={() =>
                          void updateSettings({ [ctrl.key]: !ctrl.active }, String(ctrl.key))
                        }
                        className={`mt-4 h-10 w-full rounded-xl text-xs font-extrabold tracking-wide uppercase transition-all cursor-pointer disabled:opacity-60 ${
                          isAlert
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                            : 'bg-rose-600 text-white hover:bg-rose-500'
                        }`}
                      >
                        {busyKey === ctrl.key
                          ? 'Updating...'
                          : ctrl.dangerWhenOn
                          ? ctrl.active
                            ? `Turn Off ${ctrl.label}`
                            : `Activate ${ctrl.label}`
                          : ctrl.active
                          ? `Pause ${ctrl.label}`
                          : `Enable ${ctrl.label}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#D4AF57]/30 bg-[#11081F] p-4">
                <button
                  type="button"
                  disabled={busyKey === 'sync'}
                  onClick={() => void handleSyncNow()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-600 px-4 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${busyKey === 'sync' ? 'animate-spin' : ''}`} />
                  <span>Sync 10-Page Batch Now</span>
                </button>
                <button
                  type="button"
                  disabled={busyKey === 'dedup'}
                  onClick={() => void handleDeduplicate()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-purple-400/40 bg-[#1A0D30] px-4 text-xs font-bold text-purple-100 hover:bg-purple-800/50 cursor-pointer"
                >
                  <Database className="h-4 w-4" />
                  <span>Deduplicate Library</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void updateSettings(
                      {
                        websiteStopped: false,
                        websitePrivate: false,
                        aiDisabled: false,
                        readOnlyMode: false,
                        registrationsDisabled: false,
                        allowCommunityUploads: true,
                      },
                      'restore'
                    )
                  }
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-4 text-xs font-bold text-emerald-200 hover:bg-emerald-900 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  <span>Restore Everything Online</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: BROADCAST & SITE MESSAGES */}
          {tab === 'broadcast' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <form
                onSubmit={handlePushBroadcast}
                className="space-y-4 rounded-2xl border border-[#D4AF57]/35 bg-[#11081F] p-5"
              >
                <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#F3D27A]">
                  <Megaphone className="h-5 w-5" />
                  <span>Instant Global Broadcast</span>
                </h3>
                <textarea
                  rows={3}
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  placeholder="Type a live banner message shown to EVERY visitor instantly (leave empty to clear)..."
                  className="w-full rounded-xl border border-purple-500/30 bg-[#080412] p-3 text-sm text-white focus:border-[#F3D27A] focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {(['gold', 'purple', 'crimson', 'emerald'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBroadcastColor(c)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold capitalize cursor-pointer ${
                        broadcastColor === c
                          ? 'border-[#F3D27A] bg-[#2D1F08] text-[#F3D27A]'
                          : 'border-purple-500/25 bg-[#080412] text-purple-300'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={busyKey === 'broadcast'}
                  className="h-10 w-full rounded-xl bg-gradient-to-r from-[#B8902D] to-[#F3D27A] text-xs font-extrabold text-[#0A0602] cursor-pointer"
                >
                  {busyKey === 'broadcast' ? 'Sending...' : 'Push Live Broadcast to All Users'}
                </button>
              </form>

              <div className="space-y-3 rounded-2xl border border-purple-500/30 bg-[#11081F] p-5">
                <h3 className="font-display text-lg font-bold text-white">Custom Lock & Hero Messages</h3>
                <input
                  value={siteTagline}
                  onChange={(e) => setSiteTagline(e.target.value)}
                  placeholder="Main hero tagline"
                  className="h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-xs text-white focus:border-purple-400 focus:outline-none"
                />
                <input
                  value={maintenanceBanner}
                  onChange={(e) => setMaintenanceBanner(e.target.value)}
                  placeholder="Top maintenance banner (optional)"
                  className="h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-xs text-white focus:border-purple-400 focus:outline-none"
                />
                <input
                  value={privateMsg}
                  onChange={(e) => setPrivateMsg(e.target.value)}
                  placeholder="Private Website lock message"
                  className="h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-xs text-white focus:border-purple-400 focus:outline-none"
                />
                <input
                  value={aiPausedMsg}
                  onChange={(e) => setAiPausedMsg(e.target.value)}
                  placeholder="ZM AI paused message"
                  className="h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-xs text-white focus:border-purple-400 focus:outline-none"
                />
                <input
                  type="number"
                  value={libraryTarget}
                  onChange={(e) => setLibraryTarget(e.target.value)}
                  placeholder="Library target count"
                  className="h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 font-mono text-xs text-white focus:border-purple-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busyKey === 'messages'}
                  onClick={() => void handleSaveMessages()}
                  className="h-10 w-full rounded-xl bg-purple-700 text-xs font-bold text-white hover:bg-purple-600 cursor-pointer"
                >
                  Save Site Messages
                </button>
              </div>

              <div className="space-y-3 rounded-2xl border border-purple-500/30 bg-[#11081F] p-5 lg:col-span-2">
                <h3 className="font-display text-lg font-bold text-white">Announcements</h3>
                <form onSubmit={handleCreateAnnouncement} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Title"
                    className="h-10 rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-xs text-white"
                  />
                  <input
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Announcement text"
                    className="h-10 rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-purple-700 text-xs font-bold text-white hover:bg-purple-600 cursor-pointer"
                  >
                    Publish Announcement
                  </button>
                </form>
                <div className="divide-y divide-purple-500/15">
                  {overview?.announcements.map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">{a.title}</p>
                        <p className="truncate text-xs text-purple-200/75">{a.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAnnouncement(a.id)}
                        className="shrink-0 rounded-lg border border-rose-500/40 p-1.5 text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SCRIPTS VAULT */}
          {tab === 'scripts' && (
            <div className="space-y-4">
              <form onSubmit={handleSearchScripts} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-purple-400" />
                  <input
                    value={scriptQuery}
                    onChange={(e) => setScriptQuery(e.target.value)}
                    placeholder="Search all 35,070+ scripts by title, game, or creator..."
                    className="h-10 w-full rounded-xl border border-purple-500/35 bg-[#0C0714] pr-3 pl-9 text-xs text-white focus:border-[#F3D27A] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-purple-700 px-4 text-xs font-bold text-white hover:bg-purple-600 cursor-pointer"
                >
                  Search
                </button>
              </form>

              <div className="overflow-hidden rounded-2xl border border-purple-500/25 bg-[#11081F]">
                <div className="divide-y divide-purple-500/15">
                  {scriptResults.map((sc) => (
                    <div
                      key={sc.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-white">{sc.title}</p>
                        <p className="truncate text-[11px] text-purple-300/75">
                          {sc.gameName} · by {sc.creator} · {sc.views.toLocaleString()} views
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleScript(sc.id, { verified: !sc.verified })}
                          className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                            sc.verified
                              ? 'bg-emerald-600/30 text-emerald-200'
                              : 'bg-purple-900/50 text-purple-300'
                          }`}
                        >
                          {sc.verified ? 'Verified' : 'Verify'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleScript(sc.id, {
                              status: sc.status === 'approved' ? 'pending' : 'approved',
                            })
                          }
                          className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                            sc.status === 'approved'
                              ? 'bg-purple-700/40 text-purple-100'
                              : 'bg-amber-600/30 text-amber-200'
                          }`}
                        >
                          {sc.status === 'approved' ? 'Live' : 'Pending'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteScript(sc.id)}
                          className="rounded-lg border border-rose-500/40 p-1.5 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EXECUTORS */}
          {tab === 'executors' && overview && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {overview.executors.map((ex) => (
                <div
                  key={ex.id}
                  className="space-y-3 rounded-2xl border border-purple-500/30 bg-[#11081F] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-white">{ex.name}</p>
                      <p className="text-[11px] text-purple-300/75">
                        {ex.latestVersion} · {ex.platforms.join(', ')}
                      </p>
                    </div>
                    <select
                      value={ex.status}
                      onChange={(e) =>
                        void handleUpdateExecutor(ex, {
                          status: e.target.value as ExecutorEntry['status'],
                        })
                      }
                      className="rounded-lg border border-purple-400/40 bg-[#080412] px-2.5 py-1 text-xs font-bold text-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Updated">Updated</option>
                      <option value="Patched">Patched</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 5: MEMBERS & OWNER PASSWORD */}
          {tab === 'security' && overview && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-[#D4AF57]/35 bg-[#11081F] p-5">
                <h3 className="font-display text-lg font-bold text-[#F3D27A]">
                  Change Owner Access Password
                </h3>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      value={newOwnerPass}
                      onChange={(e) => setNewOwnerPass(e.target.value)}
                      placeholder="New owner password (6+ chars)"
                      className="h-10 w-full rounded-xl border border-[#D4AF57]/35 bg-[#080412] pr-10 pl-3 text-xs text-white focus:border-[#F3D27A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass((v) => !v)}
                      className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-[#F3D27A] cursor-pointer"
                    >
                      {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    value={confirmOwnerPass}
                    onChange={(e) => setConfirmOwnerPass(e.target.value)}
                    placeholder="Confirm new password"
                    className="h-10 w-full rounded-xl border border-[#D4AF57]/35 bg-[#080412] px-3 text-xs text-white focus:border-[#F3D27A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busyKey === 'pw'}
                    className="h-10 w-full rounded-xl bg-gradient-to-r from-[#B8902D] to-[#F3D27A] text-xs font-extrabold text-[#0A0602] cursor-pointer"
                  >
                    Update Owner Password
                  </button>
                </form>
              </div>

              <div className="space-y-3 rounded-2xl border border-purple-500/30 bg-[#11081F] p-5">
                <h3 className="font-display text-lg font-bold text-white">
                  Registered Members ({overview.users.length})
                </h3>
                {overview.users.length === 0 ? (
                  <p className="text-xs text-purple-300/70">No registered members yet.</p>
                ) : (
                  <div className="max-h-72 divide-y divide-purple-500/15 overflow-y-auto">
                    {overview.users.map((u) => (
                      <div key={u.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-white">{u.username}</p>
                          <p className="truncate font-mono text-[10px] text-purple-300/75">
                            {u.id} · {u.email}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteUser(u.id)}
                          className="shrink-0 rounded-lg border border-rose-500/40 p-1.5 text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
