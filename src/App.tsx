import gsap from 'gsap';
import {
  ArrowRight,
  Crown,
  Eye,
  EyeOff,
  Lock,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AiWorkspaceModal } from './components/AiWorkspaceModal';
import { AuthModal, UploadScriptModal } from './components/AuthAndUploadModals';
import {
  ExecutorCompactCard,
  GameCard,
  ScriptCompactCard,
} from './components/CompactCards';
import { ExecutorDetailsModal, ScriptDetailsModal } from './components/DetailModals';
import { ScrollRevealStage } from './components/EntranceStages';
import { LetterbloomLoader } from './components/LetterbloomLoader';
import { Footer } from './components/Footer';
import { HeroShowcase3D } from './components/HeroShowcase3D';
import {
  AboutView,
  ContactView,
  FaqView,
  LegalView,
} from './components/InfoPagesView';
import { BottomDock } from './components/BottomDock';
import { CloudTransitionOverlay } from './components/CloudTransitionOverlay';
import { OwnerAccessModal } from './components/OwnerAccessModal';
import { SlideOutDrawer } from './components/SlideOutDrawer';
import { ThreeBackdrop } from './components/ThreeBackdrop';
import { TopHeader } from './components/TopHeader';
import { WaterScrollButton } from './components/WaterScrollButton';
import { googleSignOut } from './lib/firebaseAuth';
import {
  SCRIPT_CATEGORIES,
  type ExecutorEntry,
  type RobloxGameEntry,
  type ScriptEntry,
  type SiteSettings,
  type UserProfile,
} from './types';

type PageView =
  | 'home'
  | 'all-scripts'
  | 'all-executors'
  | 'games'
  | 'saved'
  | 'about'
  | 'faq'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'admin';

export default function App() {
  const [stage, setStage] = useState<'intro' | 'reveal' | 'portal'>('intro');
  const [cloudTransitionActive, setCloudTransitionActive] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [view, setView] = useState<PageView>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Built-in AI Workspace State
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | undefined>(undefined);
  const [aiInitialContext, setAiInitialContext] = useState<string | undefined>(undefined);
  const [liveBanner, setLiveBanner] = useState<string | null>(null);

  // Auth, Admin & Owner Tokens held strictly in memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // Data state
  const [libraryTargetCount, setLibraryTargetCount] = useState(1000000);
  const [games, setGames] = useState<RobloxGameEntry[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  const [trendingScripts, setTrendingScripts] = useState<ScriptEntry[]>([]);
  const [latestScripts, setLatestScripts] = useState<ScriptEntry[]>([]);
  const [libraryScripts, setLibraryScripts] = useState<ScriptEntry[]>([]);
  const [libraryTotal, setLibraryTotal] = useState(0);
  const [libraryTotalPages, setLibraryTotalPages] = useState(1);
  const [jumpPageInput, setJumpPageInput] = useState('');

  const [executors, setExecutors] = useState<ExecutorEntry[]>([]);

  // Filters
  const [globalSearch, setGlobalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [gameFilter, setGameFilter] = useState('');
  const [keylessOnly, setKeylessOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<'newest' | 'views' | 'likes'>('newest');
  const [page, setPage] = useState(1);

  const [execPlatformFilter, setExecPlatformFilter] = useState<string>('All');
  const [execPricingFilter, setExecPricingFilter] = useState<string>('All');
  const [execKeylessOnly, setExecKeylessOnly] = useState(false);

  // Modals, Visibility Toggles & Sync
  const [selectedScript, setSelectedScript] = useState<ScriptEntry | null>(null);
  const [selectedExecutor, setSelectedExecutor] = useState<ExecutorEntry | null>(null);
  const [executorModalSection, setExecutorModalSection] = useState<'view' | 'details'>('view');
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState('');
  const [hideHeroSearchText, setHideHeroSearchText] = useState(false);
  const [showDiscoveryPanel, setShowDiscoveryPanel] = useState(true);
  const [hideLibSearchText, setHideLibSearchText] = useState(false);
  const [hideGameFilterText, setHideGameFilterText] = useState(false);

  const heroRef = useRef<HTMLDivElement | null>(null);
  const scriptsSectionRef = useRef<HTMLElement | null>(null);

  // Apply Dark/Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // GSAP Hero Entrance
  useEffect(() => {
    if (stage !== 'portal' || !heroRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.zm-hero-anim', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, heroRef);
    return () => ctx.revert();
  }, [view, stage]);

  const openAiWorkspace = useCallback((prompt?: string, context?: string) => {
    setAiInitialPrompt(prompt);
    setAiInitialContext(context);
    setAiOpen(true);
  }, []);

  const loadOverviewAndSections = useCallback(async () => {
    try {
      const [ovRes, trendRes, latestRes, execRes] = await Promise.all([
        fetch('/api/overview'),
        fetch('/api/scripts?sort=views&limit=10'),
        fetch('/api/scripts?sort=newest&limit=10'),
        fetch('/api/executors'),
      ]);
      if (ovRes.ok) {
        const ov = await ovRes.json();
        setLibraryTargetCount(ov.libraryTargetCount ?? 1000000);
        setGames(ov.games ?? []);
        setSettings(ov.settings ?? null);
      }
      const dedupeById = (arr: ScriptEntry[]) => {
        const seen = new Set<string>();
        return arr.filter((item) => {
          if (!item?.id || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
      };

      if (trendRes.ok) {
        const tr = await trendRes.json();
        setTrendingScripts(dedupeById(tr.items ?? []));
      }
      if (latestRes.ok) {
        const lt = await latestRes.json();
        setLatestScripts(dedupeById(lt.items ?? []));
      }
      if (execRes.ok) {
        const ex = await execRes.json();
        setExecutors(ex.items ?? []);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const loadFilteredLibrary = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        q: globalSearch,
        category: categoryFilter,
        game: gameFilter,
        keyless: String(keylessOnly),
        verified: String(verifiedOnly),
        source: sourceFilter,
        sort: sortOrder,
        page: String(page),
        limit: '40',
      });
      const res = await fetch(`/api/scripts?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const seen = new Set<string>();
        const uniqueItems = (data.items ?? []).filter((item: ScriptEntry) => {
          if (!item?.id || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
        setLibraryScripts(uniqueItems);
        setLibraryTotal(data.total ?? 0);
        setLibraryTotalPages(data.totalPages ?? 1);
        if (typeof data.page === 'number' && data.page !== page) {
          setPage(data.page);
        }
      }
    } catch {
      // ignore
    }
  }, [
    globalSearch,
    categoryFilter,
    gameFilter,
    keylessOnly,
    verifiedOnly,
    sourceFilter,
    sortOrder,
    page,
  ]);

  useEffect(() => {
    loadOverviewAndSections();
  }, [loadOverviewAndSections]);

  useEffect(() => {
    loadFilteredLibrary();
  }, [loadFilteredLibrary]);

  // Real-time Server-Sent Events auto-update listener with gentle polling fallback
  useEffect(() => {
    let source: EventSource | null = null;
    let pollTimer: number | null = null;

    const refreshAll = () => {
      loadOverviewAndSections();
      loadFilteredLibrary();
    };

    try {
      source = new EventSource('/api/live/events');
      source.addEventListener('catalog_updated', refreshAll);
      source.addEventListener('executor_updated', refreshAll);
      source.addEventListener('settings_updated', refreshAll);
      source.addEventListener('announcement_published', (ev: MessageEvent) => {
        try {
          const payload = JSON.parse(ev.data);
          if (payload?.title || payload?.message) {
            setLiveBanner(
              payload.title ? `${payload.title}: ${payload.message || ''}` : String(payload.message)
            );
          }
        } catch {
          // ignore malformed event payload
        }
        refreshAll();
      });
      source.onerror = () => {
        if (!pollTimer) {
          pollTimer = window.setInterval(refreshAll, 30000);
        }
      };
    } catch {
      pollTimer = window.setInterval(refreshAll, 30000);
    }

    return () => {
      source?.close();
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [loadOverviewAndSections, loadFilteredLibrary]);

  const handleSyncExternal = async () => {
    setSyncing(true);
    setSyncFeedback('');
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: globalSearch }),
      });
      const data = await res.json();
      if (res.ok) {
        setSyncFeedback(
          `Synced ${data.importedCount} new scripts into ZERO MERCY Vault (${data.duplicatesSkipped} duplicates skipped).`
        );
        await loadOverviewAndSections();
        await loadFilteredLibrary();
      } else {
        setSyncFeedback(data.error || 'Sync rate limit reached.');
      }
    } catch {
      setSyncFeedback('Could not reach external sync service.');
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (authToken && user) {
      try {
        await fetch('/api/auth/preferences', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ themePreference: next }),
        });
      } catch {
        // non-blocking
      }
    }
  };

  const handleLikeScript = async (scriptId: string) => {
    try {
      const res = await fetch(`/api/scripts/${scriptId}/like`, {
        method: 'POST',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      });
      const data = await res.json();
      if (res.ok) {
        if (data.user) setUser(data.user);
        setSelectedScript((prev) =>
          prev && prev.id === scriptId ? { ...prev, likes: data.likes } : prev
        );
        loadOverviewAndSections();
        loadFilteredLibrary();
      }
    } catch {
      // ignore
    }
  };

  const handleBookmarkScript = async (scriptId: string) => {
    if (!authToken) {
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await fetch(`/api/scripts/${scriptId}/bookmark`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
      }
    } catch {
      // ignore
    }
  };

  const handleMenuNavigation = (dest: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    switch (dest) {
      case 'home':
        setView('home');
        break;
      case 'ai-workspace':
        openAiWorkspace();
        break;
      case 'trending-scripts':
        setSortOrder('views');
        setCategoryFilter('All');
        setKeylessOnly(false);
        setPage(1);
        setView('all-scripts');
        break;
      case 'all-scripts':
        setSortOrder('newest');
        setCategoryFilter('All');
        setKeylessOnly(false);
        setPage(1);
        setView('all-scripts');
        break;
      case 'keyless-scripts':
        setCategoryFilter('Keyless Scripts');
        setKeylessOnly(true);
        setPage(1);
        setView('all-scripts');
        break;
      case 'roblox-games':
        setView('games');
        break;
      case 'all-executors':
        setExecPlatformFilter('All');
        setView('all-executors');
        break;
      case 'android-executors':
        setExecPlatformFilter('Android');
        setView('all-executors');
        break;
      case 'windows-executors':
        setExecPlatformFilter('Windows');
        setView('all-executors');
        break;
      case 'upload-script':
        setUploadModalOpen(true);
        break;
      case 'saved':
        if (!authToken) {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        } else {
          setView('saved');
        }
        break;
      case 'about':
        setView('about');
        break;
      case 'faq':
        setView('faq');
        break;
      case 'contact':
        setView('contact');
        break;
      case 'privacy':
        setView('privacy');
        break;
      case 'terms':
        setView('terms');
        break;
      case 'admin':
        setView('admin');
        break;
      default:
        setView('home');
    }
  };

  const filteredExecutors = useMemo(() => {
    return executors.filter((ex) => {
      if (
        execPlatformFilter !== 'All' &&
        !ex.platforms.includes(execPlatformFilter as 'Windows' | 'Android' | 'iOS' | 'macOS')
      ) {
        return false;
      }
      if (execPricingFilter !== 'All' && ex.pricing !== execPricingFilter) return false;
      if (execKeylessOnly && ex.keySystem !== 'Keyless') return false;
      if (globalSearch.trim()) {
        const q = globalSearch.toLowerCase();
        return (
          ex.name.toLowerCase().includes(q) ||
          ex.developer.toLowerCase().includes(q) ||
          ex.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [executors, execPlatformFilter, execPricingFilter, execKeylessOnly, globalSearch]);

  const savedScripts = useMemo(() => {
    if (!user) return [];
    const savedSet = new Set(user.bookmarkedScriptIds);
    const pool = new Map<string, ScriptEntry>();
    [...trendingScripts, ...latestScripts, ...libraryScripts].forEach((s) => pool.set(s.id, s));
    return Array.from(pool.values()).filter((s) => savedSet.has(s.id));
  }, [user, trendingScripts, latestScripts, libraryScripts]);

  const cloudOverlay = (
    <CloudTransitionOverlay
      active={cloudTransitionActive}
      onMidpointReveal={() => {
        setStage('portal');
        window.scrollTo({ top: 0 });
      }}
      onComplete={() => setCloudTransitionActive(false)}
    />
  );

  // Stage 1: First-load Letterbloom Poppy Type Garden intro ("ZERO MERCY")
  if (stage === 'intro') {
    return (
      <>
        <LetterbloomLoader onComplete={() => setStage('reveal')} />
        {cloudOverlay}
      </>
    );
  }

  // Stage 2: Scroll-Driven Motion Reveal + Top 10 Summary
  const stageRevealView = (
    <ScrollRevealStage
      games={games}
      trendingScripts={trendingScripts}
      executors={executors}
      onEnterPortal={() => {
        if (!cloudTransitionActive) {
          setCloudTransitionActive(true);
        }
      }}
    />
  );

  // Full-Screen Website Stopped Lockdown (bypassable only by authenticated Owner)
  if (stage === 'portal' && settings?.websiteStopped && !ownerToken) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#05030A] p-6 text-center text-purple-50">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(225,29,72,0.28),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(147,51,234,0.26),transparent_60%)]"
        />
        <div className="zm-3d-elevate relative z-10 w-full max-w-lg rounded-3xl border border-rose-500/45 bg-[#120718]/95 p-8 shadow-[0_30px_90px_-15px_rgba(225,29,72,0.45)] sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-950/70 text-rose-300">
            <Power className="h-8 w-8" />
          </span>
          <p className="mt-5 font-mono text-[11px] font-bold tracking-[0.32em] text-rose-300 uppercase">
            ZERO MERCY · Maintenance Lockdown
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white sm:text-4xl">
            Website Temporarily Stopped
          </h1>
          <p className="mt-3 text-sm text-purple-200/80">
            {settings.maintenanceBanner ||
              'The ZERO MERCY website has been temporarily paused by the Owner. Please check back shortly.'}
          </p>
          <button
            type="button"
            onClick={() => setOwnerModalOpen(true)}
            className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl border border-[#D4AF57]/60 bg-[#1B1206] px-5 text-xs font-extrabold tracking-wider text-[#F3D27A] uppercase hover:bg-[#2C1E09] cursor-pointer"
          >
            <Crown className="h-4 w-4" />
            <span>Owner Access</span>
          </button>
        </div>

        <OwnerAccessModal
          isOpen={ownerModalOpen}
          ownerToken={ownerToken}
          onUnlock={(token) => {
            setOwnerToken(token);
            setAdminToken(token);
          }}
          onLock={() => {
            setOwnerToken(null);
            setAdminToken(null);
          }}
          onClose={() => setOwnerModalOpen(false)}
          onSettingsChanged={(next) => setSettings(next)}
        />
      </div>
    );
  }

  // Full-Screen Private Website Gate (Members & Owners only)
  if (stage === 'portal' && settings?.websitePrivate && !ownerToken && !user) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#06030D] p-6 text-center text-purple-50">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,87,0.22),transparent_58%),radial-gradient(ellipse_at_bottom,rgba(147,51,234,0.32),transparent_60%)]"
        />
        <div className="zm-3d-elevate relative z-10 w-full max-w-lg rounded-3xl border border-[#D4AF57]/50 bg-[#10071C]/95 p-8 shadow-[0_30px_90px_-15px_rgba(212,175,87,0.35)] sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F3D27A]/60 bg-gradient-to-br from-[#D4AF57] to-[#8C6A1C] text-[#0A0602]">
            <Lock className="h-8 w-8" />
          </span>
          <p className="mt-5 font-mono text-[11px] font-bold tracking-[0.32em] text-[#F3D27A] uppercase">
            ZERO MERCY · Private Vault
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white sm:text-4xl">
            Private Website Mode
          </h1>
          <p className="mt-3 text-sm text-purple-200/80">
            {settings.privateAccessMessage ||
              'This portal is currently set to Private Mode. Authorized members and owners only.'}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => {
                setAuthModalMode('login');
                setAuthModalOpen(true);
              }}
              className="zm-bevel-btn inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-600 px-6 text-xs font-extrabold tracking-wider text-white uppercase cursor-pointer"
            >
              <span>Member Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => setOwnerModalOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D4AF57]/60 bg-[#1B1206] px-5 text-xs font-extrabold tracking-wider text-[#F3D27A] uppercase hover:bg-[#2C1E09] cursor-pointer"
            >
              <Crown className="h-4 w-4" />
              <span>Owner Access</span>
            </button>
          </div>
        </div>

        <AuthModal
          isOpen={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(token, profile) => {
            setAuthToken(token);
            setUser(profile);
            if (profile.themePreference) setTheme(profile.themePreference);
          }}
        />
        <OwnerAccessModal
          isOpen={ownerModalOpen}
          ownerToken={ownerToken}
          onUnlock={(token) => {
            setOwnerToken(token);
            setAdminToken(token);
          }}
          onLock={() => {
            setOwnerToken(null);
            setAdminToken(null);
          }}
          onClose={() => setOwnerModalOpen(false)}
          onSettingsChanged={(next) => setSettings(next)}
        />
      </div>
    );
  }

  return (
    <>
    {stage === 'reveal' ? stageRevealView : (
    <div className="zm-portal-fade relative min-h-screen bg-[#F6F3FB] pb-24 text-zinc-900 dark:bg-[#06030D] dark:text-purple-50">
      {/* Global Full-Site 3D WebGL World */}
      <ThreeBackdrop theme={theme} />

      <div className="relative z-10 flex min-h-screen flex-col">
        {ownerToken && (settings?.websiteStopped || settings?.websitePrivate || settings?.aiDisabled) && (
          <div className="flex flex-wrap items-center justify-center gap-2 bg-gradient-to-r from-[#8C6A1C] via-[#D4AF57] to-[#8C6A1C] px-4 py-1.5 text-center text-[11px] font-extrabold tracking-wider text-[#0A0602] uppercase">
            <Crown className="h-3.5 w-3.5" />
            <span>
              Owner Bypass Active
              {settings.websiteStopped ? ' · Website Stopped' : ''}
              {settings.websitePrivate ? ' · Private Mode' : ''}
              {settings.aiDisabled ? ' · ZM AI Paused' : ''}
            </span>
            <button
              type="button"
              onClick={() => setOwnerModalOpen(true)}
              className="rounded-md bg-[#0A0602] px-2.5 py-0.5 text-[10px] font-bold text-[#F3D27A] cursor-pointer"
            >
              Manage
            </button>
          </div>
        )}
        <TopHeader
        theme={theme}
        onToggleTheme={handleToggleTheme}
        searchQuery={globalSearch}
        onSearchChange={(q) => {
          setGlobalSearch(q);
          setPage(1);
        }}
        onSearchSubmit={() => {
          setPage(1);
          setView('all-scripts');
        }}
        user={user}
        onOpenAuth={(mode) => {
          setAuthModalMode(mode);
          setAuthModalOpen(true);
        }}
        onLogout={() => {
          void googleSignOut();
          setAuthToken(null);
          setUser(null);
          if (view === 'saved') setView('home');
        }}
        onOpenMenu={() => setDrawerOpen(true)}
        onNavigate={handleMenuNavigation}
        onOpenAi={() => openAiWorkspace()}
        onOpenUpload={() => setUploadModalOpen(true)}
        activeView={view}
      />

      {settings?.globalBroadcast && (
        <div
          className={`px-4 py-2 text-center text-xs font-extrabold tracking-wide ${
            settings.globalBroadcastColor === 'crimson'
              ? 'bg-rose-700 text-white'
              : settings.globalBroadcastColor === 'emerald'
              ? 'bg-emerald-700 text-white'
              : settings.globalBroadcastColor === 'purple'
              ? 'bg-gradient-to-r from-purple-800 via-violet-700 to-fuchsia-700 text-white'
              : 'bg-gradient-to-r from-[#9C761E] via-[#F3D27A] to-[#9C761E] text-[#0A0602]'
          }`}
        >
          {settings.globalBroadcast}
        </div>
      )}

      {settings?.maintenanceBanner && (
        <div className="bg-purple-900 px-4 py-2 text-center text-xs font-semibold text-white">
          {settings.maintenanceBanner}
        </div>
      )}

      {liveBanner && (
        <div className="flex items-center justify-center gap-3 border-b border-fuchsia-400/30 bg-[#1B0C35] px-4 py-2 text-center text-xs font-medium text-purple-100">
          <span>{liveBanner}</span>
          <button
            type="button"
            onClick={() => setLiveBanner(null)}
            aria-label="Dismiss announcement"
            className="inline-flex h-5 w-5 items-center justify-center rounded-md text-purple-300 hover:bg-purple-800 hover:text-white cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <main className="flex-1">
        {view === 'home' && (
          <>
            {/* MAJESTIC 3D DARK PURPLE LUXURY HERO */}
            <section
              ref={heroRef}
              className="zm-3d-stage relative overflow-hidden py-14 lg:py-20"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(147,51,234,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(109,40,217,0.15),transparent_55%)]"
              />

              <div className="relative z-10 mx-auto max-w-[1380px] px-4 sm:px-6">
                <div className="flex flex-col gap-7">
                  <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                    <div className="max-w-3xl">
                      <h1
                        className="zm-hero-anim zm-3d-text font-display font-bold tracking-tight text-purple-950 leading-[1.06] dark:bg-gradient-to-r dark:from-white dark:via-purple-100 dark:to-purple-300 dark:bg-clip-text dark:text-transparent"
                        style={{ fontSize: 'clamp(2.25rem, 4.6vw, 4.1rem)', textWrap: 'balance' }}
                      >
                        ZERO MERCY SCRIPTS
                      </h1>
                      <p className="zm-hero-anim mt-3 text-sm font-semibold tracking-[0.14em] text-purple-800 uppercase dark:text-purple-200/95 sm:text-base">
                        EXPLORE THE MILLIONS OF SCRIPTS LIBRARY HERE!
                      </p>
                    </div>

                    <div className="zm-hero-anim flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDiscoveryPanel((v) => !v)}
                        aria-label={showDiscoveryPanel ? 'Hide discovery search panel' : 'View discovery search panel'}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3.5 text-xs font-semibold text-purple-900 shadow-sm transition-colors hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] dark:text-purple-100 whitespace-nowrap cursor-pointer"
                      >
                        {showDiscoveryPanel ? (
                          <EyeOff className="h-3.5 w-3.5 text-purple-500 dark:text-purple-300" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-purple-500 dark:text-purple-300" />
                        )}
                        <span>{showDiscoveryPanel ? 'Hide Search' : 'View Search'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-3.5 text-xs font-semibold text-white shadow-[0_8px_24px_-8px_rgba(147,51,234,0.65)] transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                      >
                        <span>Jump to Scripts</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadModalOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3.5 text-xs font-semibold text-purple-900 shadow-sm transition-colors hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] dark:text-purple-100 whitespace-nowrap cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5 text-purple-500 dark:text-purple-300" />
                        <span>Upload</span>
                      </button>
                      <button
                        type="button"
                        disabled={syncing}
                        onClick={handleSyncExternal}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3.5 text-xs font-semibold text-purple-900 shadow-sm transition-colors hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] dark:text-purple-100 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 text-purple-500 dark:text-purple-300 ${syncing ? 'animate-spin' : ''}`}
                        />
                        <span>{syncing ? 'Syncing Vault...' : 'Load +200 Scripts'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Discovery Search + Quick Filters Bar (with Eye Hide/View) */}
                  {showDiscoveryPanel && (
                    <>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setPage(1);
                          scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="zm-hero-anim zm-3d-elevate flex flex-col gap-2.5 rounded-2xl border border-purple-200 bg-white/95 p-3 shadow-[0_20px_50px_-24px_rgba(124,58,237,0.45)] dark:border-purple-500/35 dark:bg-[#120A22]/92 lg:flex-row lg:items-center"
                      >
                        <div className="relative flex-1">
                          <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-purple-400"
                          />
                          <input
                            type={hideHeroSearchText ? 'password' : 'text'}
                            value={globalSearch}
                            onChange={(e) => {
                              setGlobalSearch(e.target.value);
                              setPage(1);
                            }}
                            placeholder="Search Roblox scripts, games, creators, or tags..."
                            aria-label="Search Roblox scripts, games, and executors"
                            className="h-10 w-full rounded-xl border border-purple-200 bg-white pr-20 pl-10 text-xs text-zinc-900 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50 dark:placeholder:text-purple-300/50 sm:text-sm"
                          />
                          <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
                            {globalSearch && (
                              <button
                                type="button"
                                onClick={() => {
                                  setGlobalSearch('');
                                  setPage(1);
                                }}
                                aria-label="Clear search query"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:text-purple-700 dark:hover:text-white cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setHideHeroSearchText((v) => !v)}
                              aria-label={
                                hideHeroSearchText ? 'View search query' : 'Hide search query'
                              }
                              title={hideHeroSearchText ? 'View search' : 'Hide search'}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-purple-600 hover:text-purple-900 dark:text-purple-300 dark:hover:text-white cursor-pointer"
                            >
                              {hideHeroSearchText ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setKeylessOnly((v) => !v);
                              setPage(1);
                            }}
                            className={`h-10 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              keylessOnly
                                ? 'border-purple-500 bg-purple-600 text-white'
                                : 'border-purple-200 bg-white text-zinc-700 hover:border-purple-500 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-200'
                            }`}
                          >
                            Keyless
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setVerifiedOnly((v) => !v);
                              setPage(1);
                            }}
                            className={`h-10 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              verifiedOnly
                                ? 'border-fuchsia-400 bg-fuchsia-600 text-white'
                                : 'border-purple-200 bg-white text-zinc-700 hover:border-purple-500 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-200'
                            }`}
                          >
                            Verified
                          </button>
                          <select
                            value={sortOrder}
                            onChange={(e) => {
                              setSortOrder(e.target.value as 'newest' | 'views' | 'likes');
                              setPage(1);
                            }}
                            aria-label="Sort discovery scripts"
                            className="h-10 rounded-xl border border-purple-200 bg-white px-3 text-xs font-semibold text-zinc-800 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-100"
                          >
                            <option value="newest">Newest</option>
                            <option value="views">Most Viewed</option>
                            <option value="likes">Most Liked</option>
                          </select>
                          <button
                            type="submit"
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-5 text-xs font-bold text-white shadow-[0_8px_22px_-8px_rgba(147,51,234,0.7)] transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                          >
                            <Search className="h-3.5 w-3.5" />
                            <span>Search</span>
                          </button>
                        </div>
                      </form>

                      {/* Scrollable Horizontal Quick Category Strip */}
                      <div className="zm-hero-anim flex items-center gap-1.5 overflow-x-auto pb-1">
                        {['All', ...SCRIPT_CATEGORIES].map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setCategoryFilter(cat);
                              setPage(1);
                              scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              categoryFilter === cat
                                ? 'bg-purple-600 text-white shadow-sm'
                                : 'border border-purple-200/80 bg-white/90 text-zinc-700 hover:border-purple-500 dark:border-purple-500/20 dark:bg-[#120A22] dark:text-purple-200/85'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {syncFeedback && (
                    <p className="text-xs font-medium text-purple-700 dark:text-purple-300">
                      {syncFeedback}
                    </p>
                  )}

                  {/* Interactive 3-View WebGL Hero Showcase + Inline AI Prompt Bar */}
                  <HeroShowcase3D
                    scripts={trendingScripts.length > 0 ? trendingScripts : libraryScripts}
                    executors={executors}
                    onSelectScript={setSelectedScript}
                    onSelectExecutor={(exec) => {
                      setExecutorModalSection('view');
                      setSelectedExecutor(exec);
                    }}
                    onOpenAi={(prompt) => openAiWorkspace(prompt)}
                    onQuickCategory={(cat) => {
                      setCategoryFilter(cat);
                      setKeylessOnly(cat === 'Keyless Scripts');
                      setPage(1);
                      scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  />
                </div>
              </div>
            </section>

            {/* SECTION 1 (FIRST) — TOP 10 ROBLOX GAMES */}
            <section className="border-y border-purple-200/50 bg-[#EDE7F6]/62 py-12 dark:border-purple-500/15 dark:bg-[#0B0517]/62">
              <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
                <div className="flex items-end justify-between gap-4">
                  <h2 className="font-display text-xl font-bold text-purple-950 dark:text-purple-100 sm:text-2xl">
                    Top 10 Roblox Games
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleMenuNavigation('roblox-games')}
                    className="inline-flex items-center gap-1 rounded-xl border border-purple-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-purple-900 shadow-sm transition-colors hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] dark:text-purple-200 whitespace-nowrap cursor-pointer"
                  >
                    <span>View Games Hub</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-6 flex max-w-4xl flex-col gap-2.5">
                  {games.slice(0, 10).map((game, idx) => (
                    <GameCard
                      key={game.id}
                      game={game}
                      rank={idx + 1}
                      onViewScripts={(name) => {
                        setGameFilter(name);
                        setCategoryFilter('All');
                        setPage(1);
                        scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* SECTION 2 (SECOND) — ALL TOTAL SCRIPTS (40 SCRIPTS PER PAGE) */}
            <section
              ref={scriptsSectionRef}
              className="py-12"
            >
              <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="zm-3d-text font-display text-2xl font-bold text-purple-950 dark:text-purple-100 sm:text-3xl">
                      All Total Scripts ({libraryTotal.toLocaleString()})
                    </h2>
                    <p className="mt-1 text-xs font-medium text-zinc-600 tabular-nums dark:text-purple-300/80">
                      Page {page.toLocaleString()} of {libraryTotalPages.toLocaleString()} · 40 Scripts Per Page
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={sourceFilter}
                      onChange={(e) => {
                        setSourceFilter(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Filter scripts by channel"
                      className="h-9 rounded-xl border border-purple-200 bg-white px-3 text-xs font-semibold text-zinc-800 shadow-sm dark:border-purple-500/25 dark:bg-[#120A22] dark:text-purple-100"
                    >
                      <option value="All">All Channels</option>
                      <option value="ZERO MERCY Vault">ZERO MERCY Vault</option>
                      <option value="ZERO MERCY Index">ZERO MERCY Index</option>
                      <option value="Community">Community</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleMenuNavigation('all-scripts')}
                      className="h-9 rounded-xl border border-purple-400/50 bg-[#170C2B] px-3.5 text-xs font-semibold text-purple-100 shadow-sm hover:bg-purple-800 whitespace-nowrap cursor-pointer"
                    >
                      Full Library Filters
                    </button>
                  </div>
                </div>

                {/* 40 Scripts Grid (20 rows x 2 horizontal ScriptBox cards) */}
                {libraryScripts.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-purple-200 bg-white p-10 text-center shadow-md dark:border-purple-500/25 dark:bg-[#120A22]">
                    <p className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                      No scripts matched your active filters
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalSearch('');
                        setGameFilter('');
                        setCategoryFilter('All');
                        setKeylessOnly(false);
                        setVerifiedOnly(false);
                        setSourceFilter('All');
                        setPage(1);
                      }}
                      className="mt-4 h-9 rounded-xl bg-purple-600 px-4 text-xs font-semibold text-white cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3.5">
                    {libraryScripts.map((script) => (
                      <ScriptCompactCard
                        key={script.id}
                        script={script}
                        onSelect={setSelectedScript}
                      />
                    ))}
                  </div>
                )}

                {/* Multi-Thousand Page Navigator + Direct Jump */}
                <div className="mt-7 flex flex-col items-center justify-between gap-4 rounded-2xl border border-purple-200 bg-white p-4 shadow-md dark:border-purple-500/25 dark:bg-[#120A22] sm:flex-row">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="h-9 rounded-xl border border-purple-200 px-3 text-xs font-semibold disabled:opacity-40 dark:border-purple-500/25 cursor-pointer"
                    >
                      Previous
                    </button>

                    {Array.from(
                      new Set(
                        [
                          1,
                          page > 2 ? page - 1 : 1,
                          page,
                          page < libraryTotalPages ? page + 1 : libraryTotalPages,
                          libraryTotalPages,
                        ].filter((n) => n >= 1 && n <= libraryTotalPages)
                      )
                    )
                      .sort((a, b) => a - b)
                      .map((pageNum, idx, arr) => {
                        const prev = arr[idx - 1];
                        const needsEllipsis = prev !== undefined && pageNum - prev > 1;
                        return (
                          <span key={pageNum} className="inline-flex items-center gap-1.5">
                            {needsEllipsis && (
                              <span className="px-1 text-xs text-purple-400">…</span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setPage(pageNum);
                                scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                              }}
                              className={`h-9 min-w-9 rounded-xl px-2.5 text-xs font-bold tabular-nums cursor-pointer ${
                                page === pageNum
                                  ? 'bg-gradient-to-r from-purple-700 to-violet-600 text-white shadow-sm'
                                  : 'border border-purple-200 text-zinc-700 hover:border-purple-500 dark:border-purple-500/25 dark:text-purple-200'
                              }`}
                            >
                              {pageNum.toLocaleString()}
                            </button>
                          </span>
                        );
                      })}

                    <button
                      type="button"
                      disabled={page >= libraryTotalPages}
                      onClick={() => {
                        setPage((p) => Math.min(libraryTotalPages, p + 1));
                        scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="h-9 rounded-xl border border-purple-200 px-3 text-xs font-semibold disabled:opacity-40 dark:border-purple-500/25 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const target = Math.max(
                        1,
                        Math.min(libraryTotalPages, Number(jumpPageInput) || 1)
                      );
                      setPage(target);
                      setJumpPageInput('');
                      scriptsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="flex items-center gap-2"
                  >
                    <label
                      htmlFor="home-page-jump"
                      className="text-xs font-medium text-zinc-600 dark:text-purple-200/75"
                    >
                      Go to page:
                    </label>
                    <input
                      id="home-page-jump"
                      type="number"
                      min={1}
                      max={libraryTotalPages}
                      value={jumpPageInput}
                      onChange={(e) => setJumpPageInput(e.target.value)}
                      placeholder={`1-${libraryTotalPages}`}
                      className="h-9 w-24 rounded-xl border border-purple-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                    />
                    <button
                      type="submit"
                      className="h-9 rounded-xl bg-purple-600 px-3.5 text-xs font-bold text-white hover:bg-purple-500 cursor-pointer"
                    >
                      Go
                    </button>
                  </form>
                </div>
              </div>
            </section>

            {/* SECTION 3 (THIRD) — POPULAR EXECUTORS */}
            <section className="border-t border-purple-200/50 bg-[#EDE7F6]/62 py-12 dark:border-purple-500/15 dark:bg-[#0B0517]/62">
              <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
                <div className="flex items-end justify-between gap-4">
                  <h2 className="font-display text-2xl font-bold text-purple-950 dark:text-purple-100 sm:text-3xl">
                    Popular Executors ({executors.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleMenuNavigation('all-executors')}
                    className="inline-flex items-center gap-1 rounded-xl border border-purple-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-purple-900 shadow-sm transition-colors hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] dark:text-purple-200 whitespace-nowrap cursor-pointer"
                  >
                    <span>Executors Directory</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {executors.map((exec) => (
                    <ExecutorCompactCard
                      key={exec.id}
                      executor={exec}
                      onSelect={(item) => {
                        setExecutorModalSection('view');
                        setSelectedExecutor(item);
                      }}
                      onViewDetails={(item) => {
                        setExecutorModalSection('details');
                        setSelectedExecutor(item);
                      }}
                    />
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {/* COMPLETE SCRIPTS LIBRARY VIEW */}
        {view === 'all-scripts' && (
          <section className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6">
            <div className="flex flex-col justify-between gap-4 pb-6 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold text-purple-700 dark:text-purple-300">
                  {libraryTotal.toLocaleString()} Matching Scripts · 40 Scripts Per Page · {libraryTargetCount.toLocaleString()}+ Target
                </p>
                <h1 className="mt-0.5 font-display text-3xl font-bold text-purple-950 dark:text-white">
                  ZERO MERCY Script Library
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleSyncExternal}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-purple-300 bg-white px-4 text-xs font-semibold text-purple-900 shadow-sm dark:border-purple-500/35 dark:bg-[#120A22] dark:text-purple-100 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Syncing Next Batch...' : 'Sync Batch (+200 Scripts)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-4 text-xs font-semibold text-white shadow-sm hover:opacity-90 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Script</span>
                </button>
              </div>
            </div>

            {syncFeedback && (
              <p className="mt-3 text-xs font-medium text-purple-700 dark:text-purple-300">
                {syncFeedback}
              </p>
            )}

            {/* Filters Bar with Eye Hide/View inside every search input */}
            <div className="mt-4 space-y-4 rounded-2xl border border-purple-200 bg-white p-4 shadow-lg dark:border-purple-500/25 dark:bg-[#120A22]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-purple-400"
                  />
                  <input
                    type={hideLibSearchText ? 'password' : 'text'}
                    value={globalSearch}
                    onChange={(e) => {
                      setGlobalSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search title, creator, tag..."
                    aria-label="Search script library"
                    className="h-10 w-full rounded-xl border border-purple-200 bg-white pr-14 pl-8 text-xs text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                  />
                  <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
                    {globalSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setGlobalSearch('');
                          setPage(1);
                        }}
                        aria-label="Clear search"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 hover:text-purple-700 dark:hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHideLibSearchText((v) => !v)}
                      aria-label={hideLibSearchText ? 'View search text' : 'Hide search text'}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-purple-600 hover:text-purple-900 dark:text-purple-300 cursor-pointer"
                    >
                      {hideLibSearchText ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <input
                    type={hideGameFilterText ? 'password' : 'text'}
                    value={gameFilter}
                    onChange={(e) => {
                      setGameFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Filter by game name..."
                    aria-label="Filter scripts by game name"
                    className="h-10 w-full rounded-xl border border-purple-200 bg-white pr-14 pl-3 text-xs text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                  />
                  <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
                    {gameFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          setGameFilter('');
                          setPage(1);
                        }}
                        aria-label="Clear game filter"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 hover:text-purple-700 dark:hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHideGameFilterText((v) => !v)}
                      aria-label={hideGameFilterText ? 'View game filter' : 'Hide game filter'}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-purple-600 hover:text-purple-900 dark:text-purple-300 cursor-pointer"
                    >
                      {hideGameFilterText ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <select
                  value={sourceFilter}
                  onChange={(e) => {
                    setSourceFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by source platform"
                  className="h-10 rounded-xl border border-purple-200 bg-white px-3 text-xs text-zinc-900 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                >
                  <option value="All">All Channels</option>
                  <option value="ZERO MERCY Vault">ZERO MERCY Vault</option>
                  <option value="ZERO MERCY Index">ZERO MERCY Index</option>
                  <option value="Community">Community</option>
                </select>

                <select
                  value={sortOrder}
                  onChange={(e) => {
                    setSortOrder(e.target.value as 'newest' | 'views' | 'likes');
                    setPage(1);
                  }}
                  aria-label="Sort scripts"
                  className="h-10 rounded-xl border border-purple-200 bg-white px-3 text-xs text-zinc-900 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="views">Sort: Most Viewed</option>
                  <option value="likes">Sort: Most Liked</option>
                </select>

                <div className="flex items-center justify-between gap-2 px-1 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={keylessOnly}
                      onChange={(e) => {
                        setKeylessOnly(e.target.checked);
                        setPage(1);
                      }}
                      className="accent-purple-600"
                    />
                    <span>Keyless</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(e) => {
                        setVerifiedOnly(e.target.checked);
                        setPage(1);
                      }}
                      className="accent-fuchsia-500"
                    />
                    <span>Verified</span>
                  </label>
                </div>
              </div>

              {/* 18 Categories Selector */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['All', ...SCRIPT_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(cat);
                      setPage(1);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'border border-purple-200 text-zinc-700 hover:border-purple-500 dark:border-purple-500/20 dark:text-purple-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Cards Grid */}
            {libraryScripts.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-purple-200 bg-white p-10 text-center dark:border-purple-500/25 dark:bg-[#120A22]">
                <p className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                  No scripts matched your current filters
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setGlobalSearch('');
                    setGameFilter('');
                    setCategoryFilter('All');
                    setKeylessOnly(false);
                    setVerifiedOnly(false);
                    setSourceFilter('All');
                    setPage(1);
                  }}
                  className="mt-4 h-9 rounded-xl bg-purple-600 px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3.5">
                {libraryScripts.map((script) => (
                  <ScriptCompactCard
                    key={script.id}
                    script={script}
                    onSelect={setSelectedScript}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {libraryTotalPages > 1 && (
              <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-purple-200 bg-white p-4 shadow-md dark:border-purple-500/25 dark:bg-[#120A22] sm:flex-row">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="h-9 rounded-xl border border-purple-200 px-3 text-xs font-semibold disabled:opacity-40 dark:border-purple-500/25 cursor-pointer"
                  >
                    Previous
                  </button>

                  {Array.from(
                    new Set(
                      [
                        1,
                        page > 2 ? page - 1 : 1,
                        page,
                        page < libraryTotalPages ? page + 1 : libraryTotalPages,
                        libraryTotalPages,
                      ].filter((n) => n >= 1 && n <= libraryTotalPages)
                    )
                  )
                    .sort((a, b) => a - b)
                    .map((pageNum, idx, arr) => {
                      const prev = arr[idx - 1];
                      const needsEllipsis = prev !== undefined && pageNum - prev > 1;
                      return (
                        <span key={pageNum} className="inline-flex items-center gap-1.5">
                          {needsEllipsis && <span className="px-1 text-xs text-purple-400">…</span>}
                          <button
                            type="button"
                            onClick={() => {
                              setPage(pageNum);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className={`h-9 min-w-9 rounded-xl px-2.5 text-xs font-bold tabular-nums cursor-pointer ${
                              page === pageNum
                                ? 'bg-gradient-to-r from-purple-700 to-violet-600 text-white'
                                : 'border border-purple-200 text-zinc-700 hover:border-purple-500 dark:border-purple-500/25 dark:text-purple-200'
                            }`}
                          >
                            {pageNum.toLocaleString()}
                          </button>
                        </span>
                      );
                    })}

                  <button
                    type="button"
                    disabled={page >= libraryTotalPages}
                    onClick={() => {
                      setPage((p) => Math.min(libraryTotalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="h-9 rounded-xl border border-purple-200 px-3 text-xs font-semibold disabled:opacity-40 dark:border-purple-500/25 cursor-pointer"
                  >
                    Next
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const target = Math.max(
                      1,
                      Math.min(libraryTotalPages, Number(jumpPageInput) || 1)
                    );
                    setPage(target);
                    setJumpPageInput('');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex items-center gap-2"
                >
                  <label
                    htmlFor="lib-page-jump"
                    className="text-xs font-medium text-zinc-600 dark:text-purple-200/75"
                  >
                    Go to page:
                  </label>
                  <input
                    id="lib-page-jump"
                    type="number"
                    min={1}
                    max={libraryTotalPages}
                    value={jumpPageInput}
                    onChange={(e) => setJumpPageInput(e.target.value)}
                    placeholder={`1-${libraryTotalPages}`}
                    className="h-9 w-24 rounded-xl border border-purple-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-xl bg-purple-600 px-3 text-xs font-bold text-white hover:bg-purple-500 cursor-pointer"
                  >
                    Go
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* EXECUTORS DIRECTORY VIEW */}
        {view === 'all-executors' && (
          <section className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6">
            <div className="pb-4">
              <p className="text-xs font-semibold text-purple-700 dark:text-purple-300">
                Verified Cross-Platform Directory
              </p>
              <h1 className="mt-0.5 font-display text-3xl font-bold text-purple-950 dark:text-white">
                Roblox Executors Directory
              </h1>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple-200 bg-white p-4 shadow-md dark:border-purple-500/25 dark:bg-[#120A22]">
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Windows', 'Android', 'iOS', 'macOS'].map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setExecPlatformFilter(plat)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      execPlatformFilter === plat
                        ? 'bg-purple-600 text-white'
                        : 'border border-purple-200 text-zinc-700 dark:border-purple-500/25 dark:text-purple-200'
                    }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <select
                  value={execPricingFilter}
                  onChange={(e) => setExecPricingFilter(e.target.value)}
                  className="h-9 rounded-xl border border-purple-200 bg-white px-3 dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-100"
                >
                  <option value="All">Free & Paid</option>
                  <option value="Free">Free Only</option>
                  <option value="Paid">Paid Only</option>
                </select>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={execKeylessOnly}
                    onChange={(e) => setExecKeylessOnly(e.target.checked)}
                    className="accent-purple-600"
                  />
                  <span>Keyless Only</span>
                </label>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredExecutors.map((exec) => (
                <ExecutorCompactCard
                  key={exec.id}
                  executor={exec}
                  onSelect={(item) => {
                    setExecutorModalSection('view');
                    setSelectedExecutor(item);
                  }}
                  onViewDetails={(item) => {
                    setExecutorModalSection('details');
                    setSelectedExecutor(item);
                  }}
                />
              ))}
            </div>
          </section>
        )}

        {/* ROBLOX GAMES HUB */}
        {view === 'games' && (
          <section className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6">
            <h1 className="font-display text-3xl font-bold text-purple-950 dark:text-purple-100">
              Top Roblox Games
            </h1>
            <div className="mt-6 flex max-w-4xl flex-col gap-2.5">
              {games.map((game, idx) => (
                <GameCard
                  key={game.id}
                  game={game}
                  rank={idx + 1}
                  onViewScripts={(name) => {
                    setGameFilter(name);
                    setCategoryFilter('All');
                    setPage(1);
                    setView('all-scripts');
                  }}
                />
              ))}
            </div>
          </section>
        )}

        {/* SAVED SCRIPTS */}
        {view === 'saved' && (
          <section className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6">
            <div className="flex items-center justify-between pb-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-purple-950 dark:text-purple-100">
                  Saved Scripts ({savedScripts.length})
                </h1>
                <p className="mt-1 text-xs text-zinc-600 dark:text-purple-200/75">
                  Signed in as {user?.username} · ID: {user?.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setView('all-scripts')}
                className="h-9 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-4 text-xs font-semibold text-white cursor-pointer"
              >
                Browse More Scripts
              </button>
            </div>

            {savedScripts.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-purple-200 bg-white p-10 text-center dark:border-purple-500/25 dark:bg-[#120A22]">
                <ShieldCheck className="mx-auto h-8 w-8 text-purple-500 dark:text-purple-300" />
                <p className="mt-3 text-sm text-zinc-600 dark:text-purple-200/75">
                  You have not saved any scripts yet. Open any script card and click Save.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3.5">
                {savedScripts.map((script) => (
                  <ScriptCompactCard
                    key={script.id}
                    script={script}
                    onSelect={setSelectedScript}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {view === 'about' && <AboutView onBackHome={() => setView('home')} />}
        {view === 'faq' && <FaqView />}
        {view === 'contact' && <ContactView />}
        {view === 'privacy' && <LegalView mode="privacy" />}
        {view === 'terms' && <LegalView mode="terms" />}
        {view === 'admin' && (
          <AdminDashboardView
            adminToken={adminToken}
            onAdminToken={setAdminToken}
            onDataUpdated={() => {
              loadOverviewAndSections();
              loadFilteredLibrary();
            }}
          />
        )}
      </main>

      <Footer onNavigate={handleMenuNavigation} />
      </div>

      {/* Majestic Centered Bottom Navigation Dock: Scripts · Executors · Games · ZM AI · Owner */}
      {!aiOpen && !selectedScript && !selectedExecutor && !ownerModalOpen && !authModalOpen && (
        <BottomDock
          activeView={view}
          aiDisabled={Boolean(settings?.aiDisabled)}
          ownerUnlocked={Boolean(ownerToken)}
          onNavigateScripts={() => {
            setView('all-scripts');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNavigateExecutors={() => {
            setView('all-executors');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNavigateGames={() => {
            setView('games');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenAi={() => openAiWorkspace()}
          onOpenOwner={() => setOwnerModalOpen(true)}
        />
      )}

      {/* iPhone Liquid-Glass Floating Water Scroll Up / Down Button */}
      {!aiOpen && !selectedScript && !selectedExecutor && !ownerModalOpen && !authModalOpen && (
        <WaterScrollButton />
      )}

      <SlideOutDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectDestination={handleMenuNavigation}
        user={user}
      />

      <ScriptDetailsModal
        script={selectedScript}
        isLiked={Boolean(selectedScript && user?.likedScriptIds.includes(selectedScript.id))}
        isBookmarked={Boolean(
          selectedScript && user?.bookmarkedScriptIds.includes(selectedScript.id)
        )}
        onLike={handleLikeScript}
        onBookmark={handleBookmarkScript}
        onClose={() => setSelectedScript(null)}
        onAskAi={(prompt, context) => openAiWorkspace(prompt, context)}
      />

      <ExecutorDetailsModal
        executor={selectedExecutor}
        initialSection={executorModalSection}
        onClose={() => setSelectedExecutor(null)}
        onAskAi={(prompt, context) => openAiWorkspace(prompt, context)}
      />

      <AiWorkspaceModal
        isOpen={aiOpen}
        initialPrompt={aiInitialPrompt}
        initialContext={aiInitialContext}
        aiDisabled={Boolean(settings?.aiDisabled)}
        aiDisabledMessage={settings?.aiDisabledMessage}
        ownerToken={ownerToken}
        onClose={() => {
          setAiOpen(false);
          setAiInitialPrompt(undefined);
          setAiInitialContext(undefined);
        }}
      />

      <OwnerAccessModal
        isOpen={ownerModalOpen}
        ownerToken={ownerToken}
        onUnlock={(token) => {
          setOwnerToken(token);
          setAdminToken(token);
        }}
        onLock={() => {
          setOwnerToken(null);
          setAdminToken(null);
        }}
        onClose={() => setOwnerModalOpen(false)}
        onSettingsChanged={(next) => {
          setSettings(next);
          loadOverviewAndSections();
        }}
      />

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(token, profile) => {
          setAuthToken(token);
          setUser(profile);
          if (profile.themePreference) setTheme(profile.themePreference);
        }}
      />

      <UploadScriptModal
        isOpen={uploadModalOpen}
        authToken={authToken}
        onClose={() => setUploadModalOpen(false)}
        onRequireLogin={() => {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onUploaded={() => {
          loadOverviewAndSections();
          loadFilteredLibrary();
        }}
      />
    </div>
    )}
    {cloudOverlay}
    </>
  );
}
