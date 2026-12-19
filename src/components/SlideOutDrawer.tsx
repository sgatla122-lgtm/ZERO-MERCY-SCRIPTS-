import {
  Bookmark,
  Cpu,
  FileText,
  Flame,
  Gamepad2,
  HelpCircle,
  Home,
  Info,
  KeyRound,
  Layers,
  Mail,
  Monitor,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types';
import { ZmLogo } from './ZmLogo';

interface SlideOutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectDestination: (dest: string) => void;
  user: UserProfile | null;
}

export function SlideOutDrawer({
  isOpen,
  onClose,
  onSelectDestination,
  user,
}: SlideOutDrawerProps) {
  if (!isOpen) return null;

  const menuGroups = [
    {
      label: 'Discover',
      items: [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'ai-workspace', label: 'ZM AI', icon: Sparkles },
        { id: 'trending-scripts', label: 'Trending Scripts', icon: Flame },
        { id: 'all-scripts', label: 'All Scripts', icon: Layers },
        { id: 'keyless-scripts', label: 'Keyless Scripts', icon: KeyRound },
        { id: 'roblox-games', label: 'Roblox Games', icon: Gamepad2 },
      ],
    },
    {
      label: 'Executors',
      items: [
        { id: 'all-executors', label: 'Executors', icon: Cpu },
        { id: 'android-executors', label: 'Android Executors', icon: Smartphone },
        { id: 'windows-executors', label: 'Windows Executors', icon: Monitor },
      ],
    },
    {
      label: 'Community & Account',
      items: [
        { id: 'upload-script', label: 'Upload Script', icon: Upload },
        { id: 'saved', label: 'Saved Scripts', icon: Bookmark },
        { id: 'admin', label: user?.role === 'admin' ? 'Admin Dashboard' : 'Admin Access', icon: ShieldAlert },
      ],
    },
    {
      label: 'Information',
      items: [
        { id: 'about', label: 'About ZERO MERCY', icon: Info },
        { id: 'faq', label: 'FAQ', icon: HelpCircle },
        { id: 'contact', label: 'Contact', icon: Mail },
        { id: 'privacy', label: 'Privacy Policy', icon: Shield },
        { id: 'terms', label: 'Terms of Service', icon: FileText },
      ],
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Site navigation menu"
      className="fixed inset-0 z-50 flex justify-end bg-[#040108]/88"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-xs flex-col border-l border-purple-200 bg-[#F6F3FB] shadow-2xl dark:border-purple-500/25 dark:bg-[#0D061A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <ZmLogo variant="brand" className="h-8 w-8 drop-shadow-[0_0_10px_rgba(244,63,94,0.45)]" />
            <p className="font-display text-sm font-bold tracking-wider text-purple-950 dark:text-purple-100">
              ZERO MERCY
            </p>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-purple-200 text-zinc-700 hover:border-purple-500 hover:bg-purple-100 dark:border-purple-500/30 dark:text-purple-200 dark:hover:bg-purple-900/40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
          {menuGroups.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-purple-700/70 uppercase dark:text-purple-300/60">
                {group.label}
              </p>
              <nav className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectDestination(item.id);
                        onClose();
                      }}
                      className="flex min-h-[40px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-zinc-800 transition-colors hover:bg-purple-100 hover:text-purple-950 dark:text-purple-100/90 dark:hover:bg-purple-900/40 dark:hover:text-white"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-purple-600 dark:text-purple-300" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
