import { ZmLogo } from './ZmLogo';

interface FooterProps {
  onNavigate: (view: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="relative z-10 border-t border-purple-200/70 bg-[#EDE7F6]/85 py-10 dark:border-purple-500/20 dark:bg-[#05020A]/85">
      <div className="mx-auto flex max-w-[1380px] flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <ZmLogo variant="brand" className="h-9 w-9 drop-shadow-[0_0_12px_rgba(244,63,94,0.45)]" />
            <p className="font-display text-base font-bold tracking-wider text-purple-950 dark:text-purple-100">
              ZERO MERCY
            </p>
          </div>
          <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-purple-300/65">
            EXPLORE THE MILLIONS OF SCRIPTS LIBRARY HERE!
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-xs text-zinc-600 dark:text-purple-200/75">
          {[
            { id: 'all-scripts', label: 'All Scripts' },
            { id: 'all-executors', label: 'Executors' },
            { id: 'about', label: 'About' },
            { id: 'faq', label: 'FAQ' },
            { id: 'contact', label: 'Contact' },
            { id: 'privacy', label: 'Privacy' },
            { id: 'terms', label: 'Terms' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="transition-colors hover:text-purple-700 dark:hover:text-purple-300 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </footer>
  );
}
