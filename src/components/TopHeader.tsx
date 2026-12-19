import { Cpu, Eye, EyeOff, Gamepad2, Layers, LogIn, Menu, Moon, Plus, Search, ShieldCheck, Sun, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../types';
import { ZmLogo } from './ZmLogo';

interface TopHeaderProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  user: UserProfile | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onLogout: () => void;
  onOpenMenu: () => void;
  onNavigate: (view: string) => void;
  onOpenAi?: () => void;
  onOpenUpload?: () => void;
  activeView?: string;
}

export function TopHeader({
  theme,
  onToggleTheme,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  user,
  onOpenAuth,
  onLogout,
  onOpenMenu,
  onNavigate,
  onOpenAi,
  onOpenUpload,
  activeView,
}: TopHeaderProps) {
  const [hideSearchText, setHideSearchText] = useState(false);

  const sessionTabs = [
    { id: 'all-scripts', viewKey: 'all-scripts', label: 'Scripts Catalog', icon: Layers },
    { id: 'roblox-games', viewKey: 'games', label: 'Roblox Games', icon: Gamepad2 },
    { id: 'all-executors', viewKey: 'all-executors', label: 'Executors Directory', icon: Cpu },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-purple-200/70 bg-[#F6F3FB]/95 shadow-[0_8px_30px_-14px_rgba(76,29,149,0.18)] dark:border-purple-500/20 dark:bg-[#07030F]/95 dark:shadow-[0_12px_36px_-16px_rgba(124,58,237,0.45)]">
      <div className="mx-auto flex h-16 max-w-[1380px] min-w-0 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Left: ZERO MERCY Wordmark */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex min-w-0 items-center gap-2 rounded-md text-left whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 sm:gap-2.5"
          >
            <ZmLogo variant="brand" className="h-9 w-9 drop-shadow-[0_0_12px_rgba(244,63,94,0.55)] sm:h-10 sm:w-10" />
            <span className="truncate font-display text-sm font-bold tracking-wider text-purple-950 dark:text-purple-100 sm:text-lg">
              ZERO MERCY
            </span>
          </button>
        </div>

        {/* Center/Right: Top Search Bar + Eye Hide/View + Search Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="hidden max-w-md flex-1 items-center gap-1.5 rounded-xl border border-purple-200 bg-white p-1 shadow-sm focus-within:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] md:flex"
        >
          <div className="relative flex flex-1 items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-purple-400"
            />
            <input
              type={hideSearchText ? 'password' : 'text'}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search scripts, games, executors..."
              aria-label="Global top search"
              className="h-8 w-full bg-transparent pr-14 pl-8 text-xs text-zinc-900 placeholder:text-zinc-500 focus:outline-none dark:text-purple-50 dark:placeholder:text-purple-300/50"
            />
            <div className="absolute right-1 flex items-center gap-0.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  title="Clear search"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 hover:text-purple-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setHideSearchText((v) => !v)}
                aria-label={hideSearchText ? 'View search query' : 'Hide search query'}
                title={hideSearchText ? 'View search' : 'Hide search'}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-purple-600 hover:text-purple-900 dark:text-purple-300 dark:hover:text-white cursor-pointer"
              >
                {hideSearchText ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-700 to-violet-600 px-3.5 text-xs font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
          >
            <Search className="h-3 w-3" />
            <span>Search</span>
          </button>
        </form>

        {/* Right Controls: AI, Upload, Auth, Theme, Luxury Menu Button */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {onOpenAi && (
            <button
              type="button"
              onClick={onOpenAi}
              aria-label="Open ZM AI"
              className="hidden h-9 shrink-0 items-center gap-1.5 rounded-xl border border-fuchsia-400/55 bg-purple-100 px-3 text-xs font-bold text-purple-900 shadow-sm transition-colors hover:bg-purple-700 hover:text-white dark:border-fuchsia-400/45 dark:bg-[#1E0F3A] dark:text-fuchsia-200 dark:hover:bg-purple-600 dark:hover:text-white whitespace-nowrap cursor-pointer sm:inline-flex"
            >
              <ZmLogo variant="ai" className="h-5 w-5" label="ZM AI logo" />
              <span>ZM AI</span>
            </button>
          )}

          {onOpenUpload && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="zm-bevel-btn hidden h-9 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold text-white whitespace-nowrap cursor-pointer xl:inline-flex"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Upload</span>
            </button>
          )}

          {user ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('saved')}
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] dark:text-purple-100 whitespace-nowrap cursor-pointer sm:inline-flex"
              >
                <span>{user.username}</span>
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="hidden h-9 items-center gap-1 rounded-xl border border-purple-500/50 bg-purple-900/25 px-2.5 text-xs font-semibold text-purple-700 dark:text-purple-200 whitespace-nowrap cursor-pointer sm:inline-flex"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex h-8 items-center rounded-xl border border-purple-200 px-2 text-[11px] font-medium text-zinc-700 hover:bg-purple-100 dark:border-purple-500/25 dark:text-purple-200 dark:hover:bg-purple-900/35 whitespace-nowrap cursor-pointer sm:h-9 sm:px-3 sm:text-xs"
              >
                Log Out
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-purple-200 bg-white px-2 text-[11px] font-semibold text-zinc-800 transition-colors hover:border-purple-500 dark:border-purple-500/35 dark:bg-[#120A22] dark:text-purple-100 whitespace-nowrap cursor-pointer sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs"
              >
                <LogIn className="h-3.5 w-3.5 text-purple-500 dark:text-purple-300" />
                <span>Log In</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="hidden h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-3 text-xs font-semibold text-white shadow-[0_6px_18px_-6px_rgba(147,51,234,0.65)] transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer sm:inline-flex"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Sign Up</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-200 bg-white text-purple-700 transition-colors hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22] dark:text-purple-200 cursor-pointer sm:h-9 sm:w-9"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            title="Open navigation menu"
            className="zm-bevel-btn inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-fuchsia-300/60 bg-gradient-to-r from-purple-700 via-violet-600 to-fuchsia-600 px-2.5 text-[11px] font-bold tracking-wider text-white uppercase shadow-[0_0_22px_-4px_rgba(168,85,247,0.85)] transition-all hover:brightness-110 whitespace-nowrap cursor-pointer sm:h-9 sm:px-3.5 sm:text-xs"
          >
            <Menu className="h-4 w-4 shrink-0" strokeWidth={2.5} />
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Session Switcher Strip */}
      <div className="border-t border-purple-200/60 bg-[#EDE7F6]/90 dark:border-purple-500/15 dark:bg-[#0B0517]/95">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2 overflow-x-auto px-3 py-1.5 sm:px-6">
          <div className="flex items-center gap-1.5">
            {sessionTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.viewKey;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-purple-700 text-white shadow-sm'
                      : 'text-purple-900/80 hover:bg-purple-200/60 hover:text-purple-950 dark:text-purple-200/80 dark:hover:bg-purple-900/45 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {onOpenAi && (
            <button
              type="button"
              onClick={onOpenAi}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-fuchsia-400/40 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-purple-900 hover:border-purple-500 dark:bg-[#160B2B] dark:text-fuchsia-200 dark:hover:border-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              <ZmLogo variant="ai" className="h-4 w-4" label="ZM AI logo" />
              <span>ZM AI</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Compact Top Search Row with Eye Icon & Search Button */}
      <div className="border-t border-purple-200/40 px-3 pt-2 pb-2.5 dark:border-purple-500/10 md:hidden">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="flex items-center gap-1.5 rounded-xl border border-purple-200 bg-white p-1 dark:border-purple-500/30 dark:bg-[#120A22]"
        >
          <div className="relative flex flex-1 items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-purple-400"
            />
            <input
              type={hideSearchText ? 'password' : 'text'}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search scripts, games..."
              aria-label="Mobile top search"
              className="h-8 w-full bg-transparent pr-14 pl-8 text-xs text-zinc-900 placeholder:text-zinc-500 focus:outline-none dark:text-purple-50 dark:placeholder:text-purple-300/50"
            />
            <div className="absolute right-1 flex items-center gap-0.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear mobile search"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setHideSearchText((v) => !v)}
                aria-label={hideSearchText ? 'View search query' : 'Hide search query'}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-purple-500 dark:text-purple-300 cursor-pointer"
              >
                {hideSearchText ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-purple-700 to-violet-600 px-3 text-xs font-bold text-white cursor-pointer"
          >
            <Search className="h-3 w-3" />
            <span>Search</span>
          </button>
        </form>
      </div>
    </header>
  );
}
