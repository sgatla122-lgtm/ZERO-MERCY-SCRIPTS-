import { CheckCircle2, Eye, EyeOff, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import type {
  AnnouncementEntry,
  ExecutorEntry,
  ScriptEntry,
  SiteSettings,
  SyncLogEntry,
  UserProfile,
} from '../types';

interface AdminDashboardViewProps {
  adminToken: string | null;
  onAdminToken: (token: string | null) => void;
  onDataUpdated: () => void;
}

interface AdminOverviewResponse {
  analytics: {
    totalScripts: number;
    approvedScripts: number;
    pendingScripts: number;
    totalViews: number;
    totalLikes: number;
    totalUsers: number;
    totalExecutors: number;
  };
  pendingQueue: ScriptEntry[];
  allScripts: ScriptEntry[];
  executors: ExecutorEntry[];
  users: UserProfile[];
  announcements: AnnouncementEntry[];
  syncLogs: SyncLogEntry[];
  settings: SiteSettings;
}

export function AdminDashboardView({
  adminToken,
  onAdminToken,
  onDataUpdated,
}: AdminDashboardViewProps) {
  const [adminConfigured, setAdminConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authError, setAuthError] = useState('');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'scripts' | 'executors' | 'settings'>('overview');
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status');
      const data = (await res.json()) as { adminConfigured: boolean };
      setAdminConfigured(data.adminConfigured);
    } catch {
      setAdminConfigured(true);
    }
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onAdminToken(null);
        return;
      }
      const data = (await res.json()) as AdminOverviewResponse;
      setOverview(data);
    } catch {
      // ignore
    }
  }, [adminToken, onAdminToken]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = adminConfigured ? '/api/admin/login' : '/api/admin/claim';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authorization failed.');
        return;
      }
      setPasscode('');
      setAdminConfigured(true);
      onAdminToken(data.token);
    } catch {
      setAuthError('Network error.');
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as { importedCount: number; duplicatesSkipped: number };
      setStatusMessage(
        `Sync finished: ${data.importedCount} imported, ${data.duplicatesSkipped} duplicates skipped.`
      );
      await fetchOverview();
      onDataUpdated();
    } finally {
      setSyncing(false);
    }
  };

  const handleDeduplicate = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/deduplicate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = (await res.json()) as { removed: number };
    setStatusMessage(`Deduplication completed: ${data.removed} duplicate entries removed.`);
    await fetchOverview();
    onDataUpdated();
  };

  const handleScriptPatch = async (id: string, patch: Partial<ScriptEntry>) => {
    if (!adminToken) return;
    await fetch(`/api/admin/scripts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    await fetchOverview();
    onDataUpdated();
  };

  const handleDeleteScript = async (id: string) => {
    if (!adminToken) return;
    await fetch(`/api/admin/scripts/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    await fetchOverview();
    onDataUpdated();
  };

  const handleExecutorStatus = async (id: string, status: ExecutorEntry['status']) => {
    if (!adminToken) return;
    await fetch(`/api/admin/executors/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    await fetchOverview();
    onDataUpdated();
  };

  const handleUpdateSettings = async (patch: Partial<SiteSettings>) => {
    if (!adminToken) return;
    await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    await fetchOverview();
    onDataUpdated();
  };

  const handlePublishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    await fetch('/api/admin/announcements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ title: annTitle, message: annBody }),
    });
    setAnnTitle('');
    setAnnBody('');
    setStatusMessage('Announcement published.');
    await fetchOverview();
    onDataUpdated();
  };

  if (!adminToken) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border border-purple-400/35 bg-white p-6 shadow-2xl dark:bg-[#120A22] sm:p-8">
          <ShieldAlert className="h-8 w-8 text-purple-600 dark:text-purple-300" />
          <h1 className="mt-3 font-display text-2xl font-bold text-zinc-900 dark:text-white">
            {adminConfigured === false ? 'Claim Administrator Access' : 'Administrator Sign-In'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-purple-200/70">
            {adminConfigured === false
              ? 'Set your initial administrator passcode (minimum 8 characters) to lock and protect server-side dashboard controls.'
              : 'Enter the server administrator passcode to manage scripts, executors, sync logs, and site settings.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            <div className="relative">
              <input
                type={showPasscode ? 'text' : 'password'}
                required
                minLength={8}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Administrator passcode"
                className="h-10 w-full rounded-xl border border-purple-200 bg-white pr-11 pl-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
              />
              <button
                type="button"
                onClick={() => setShowPasscode((v) => !v)}
                aria-label={showPasscode ? 'Hide passcode' : 'View passcode'}
                title={showPasscode ? 'Hide passcode' : 'View passcode'}
                className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-purple-600 hover:bg-purple-100 dark:text-purple-300 dark:hover:bg-purple-900/40 cursor-pointer"
              >
                {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {authError && <p className="text-xs font-medium text-rose-500">{authError}</p>}
            <button
              type="submit"
              className="h-10 w-full rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              {adminConfigured === false ? 'Claim Admin & Unlock' : 'Unlock Admin Dashboard'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-purple-950 dark:text-purple-100">
            ZERO MERCY Administrator Dashboard
          </h1>
          <p className="mt-1 text-xs text-zinc-600 dark:text-purple-200/70">
            Server-authorized script moderation, platform sync, executor tracking, and analytics.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncNow}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-3.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing Vault...' : 'Sync ZERO MERCY Vault'}</span>
          </button>
          <button
            type="button"
            onClick={handleDeduplicate}
            className="inline-flex h-9 items-center rounded-xl border border-purple-200 px-3.5 text-xs font-semibold text-zinc-800 hover:border-purple-500 dark:border-purple-500/30 dark:text-purple-100 cursor-pointer"
          >
            Deduplicate Index
          </button>
          <button
            type="button"
            onClick={() => onAdminToken(null)}
            className="inline-flex h-9 items-center rounded-xl border border-purple-200 px-3 text-xs font-medium text-zinc-600 dark:border-purple-500/25 dark:text-purple-200/75 cursor-pointer"
          >
            Lock Admin
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="mt-4 rounded-xl border border-purple-400/40 bg-purple-500/15 px-4 py-2.5 text-xs font-medium text-purple-900 dark:text-purple-200">
          {statusMessage}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 pb-4">
        {(['overview', 'scripts', 'executors', 'settings'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize cursor-pointer ${
              activeTab === tab
                ? 'bg-purple-600 text-white shadow-sm'
                : 'border border-purple-200 text-zinc-700 hover:border-purple-500 dark:border-purple-500/25 dark:text-purple-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {overview && activeTab === 'overview' && (
        <div className="mt-4 space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Indexed Scripts', val: overview.analytics.approvedScripts },
              { label: 'Pending Queue', val: overview.analytics.pendingScripts },
              { label: 'Total Views', val: overview.analytics.totalViews.toLocaleString() },
              { label: 'Total Likes', val: overview.analytics.totalLikes.toLocaleString() },
              { label: 'Executors', val: overview.analytics.totalExecutors },
              { label: 'Registered Users', val: overview.analytics.totalUsers },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-purple-200 bg-white p-4 shadow-sm dark:border-purple-500/25 dark:bg-[#120A22]"
              >
                <p className="text-[11px] text-zinc-500 dark:text-purple-300/65">{kpi.label}</p>
                <p className="mt-1 font-display text-xl font-bold text-zinc-900 tabular-nums dark:text-white">
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          {/* Sync Logs */}
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-purple-100">
              Synchronization Logs
            </h2>
            <div className="mt-3 space-y-2">
              {overview.syncLogs.slice(0, 8).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-200 bg-white px-4 py-3 text-xs dark:border-purple-500/20 dark:bg-[#120A22]"
                >
                  <span className="font-semibold text-zinc-900 dark:text-purple-100">
                    {log.platform} · {log.message}
                  </span>
                  <span className="text-zinc-500 tabular-nums dark:text-purple-300/60">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {overview && activeTab === 'scripts' && (
        <div className="mt-4 space-y-6">
          {overview.pendingQueue.length > 0 && (
            <div>
              <h2 className="font-display text-lg font-bold text-rose-500">
                Pending Moderation Queue ({overview.pendingQueue.length})
              </h2>
              <div className="mt-3 space-y-2">
                {overview.pendingQueue.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-white p-4 dark:bg-[#120A22]"
                  >
                    <div>
                      <p className="text-sm font-bold text-zinc-900 dark:text-white">{s.title}</p>
                      <p className="text-xs text-zinc-500 dark:text-purple-300/65">
                        {s.gameName} · by {s.creator}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleScriptPatch(s.id, { status: 'approved', verified: true })}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Approve & Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteScript(s.id)}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-purple-100">
              Manage Indexed Scripts
            </h2>
            <div className="mt-3 space-y-2">
              {overview.allScripts.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-200 bg-white px-4 py-3 text-xs dark:border-purple-500/20 dark:bg-[#120A22]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-zinc-900 dark:text-white">
                      {s.title}
                    </p>
                    <p className="text-zinc-500 dark:text-purple-300/65">
                      {s.gameName} · {s.sourcePlatform} · {s.views.toLocaleString()} views
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleScriptPatch(s.id, { verified: !s.verified })}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium cursor-pointer ${
                        s.verified
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                          : 'border-purple-200 text-zinc-600 dark:border-purple-500/30 dark:text-purple-200'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{s.verified ? 'Verified' : 'Mark Verified'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteScript(s.id)}
                      aria-label={`Delete ${s.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-purple-200 text-rose-500 hover:bg-rose-500/10 dark:border-purple-500/25 cursor-pointer"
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

      {overview && activeTab === 'executors' && (
        <div className="mt-4 space-y-3">
          {overview.executors.map((exec) => (
            <div
              key={exec.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-200 bg-white px-4 py-3 text-xs dark:border-purple-500/20 dark:bg-[#120A22]"
            >
              <div>
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  {exec.name} ({exec.latestVersion})
                </p>
                <p className="text-zinc-500 dark:text-purple-300/65">
                  {exec.platforms.join(' / ')} · {exec.uncRating}
                </p>
              </div>
              <div className="flex gap-1.5">
                {(['Active', 'Updated', 'Patched'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => handleExecutorStatus(exec.id, status)}
                    className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                      exec.status === status
                        ? 'bg-purple-600 text-white'
                        : 'border border-purple-200 text-zinc-700 dark:border-purple-500/30 dark:text-purple-200'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {overview && activeTab === 'settings' && (
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-purple-200 bg-white p-6 dark:border-purple-500/25 dark:bg-[#120A22]">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-purple-100">
              Platform Controls
            </h2>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700 dark:text-purple-100">
              <span>Automatic External Sync (30m)</span>
              <input
                type="checkbox"
                checked={overview.settings.autoSyncEnabled}
                onChange={(e) => handleUpdateSettings({ autoSyncEnabled: e.target.checked })}
                className="accent-purple-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700 dark:text-purple-100">
              <span>Allow Community Script Uploads</span>
              <input
                type="checkbox"
                checked={overview.settings.allowCommunityUploads}
                onChange={(e) =>
                  handleUpdateSettings({ allowCommunityUploads: e.target.checked })
                }
                className="accent-purple-600"
              />
            </label>
          </div>

          <form
            onSubmit={handlePublishAnnouncement}
            className="space-y-3 rounded-2xl border border-purple-200 bg-white p-6 dark:border-purple-500/25 dark:bg-[#120A22]"
          >
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-purple-100">
              Publish Announcement
            </h2>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title"
              className="h-10 w-full rounded-xl border border-purple-200 bg-white px-3 text-sm text-zinc-900 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
            />
            <textarea
              rows={2}
              required
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Announcement details..."
              className="w-full rounded-xl border border-purple-200 bg-white p-3 text-sm text-zinc-900 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
            />
            <button
              type="submit"
              className="h-10 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              Publish Announcement
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
