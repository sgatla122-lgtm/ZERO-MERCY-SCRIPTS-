import { CheckCircle2, ChevronDown } from 'lucide-react';
import { FormEvent, useState } from 'react';

export function AboutView({ onBackHome }: { onBackHome: () => void }) {
  const mission = [
    'Provide an organized script library with verified category and game filters.',
    'Make script discovery easy across Windows, Android, iOS, and macOS setups.',
    'Provide detailed executor information with transparent UNC/sUNC and status tracking.',
    'Keep the community updated through automated feed synchronization.',
    'Offer 100% free access to available scripting resources with zero paywalls.',
  ];

  return (
    <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-purple-300/60 bg-white p-8 shadow-xl dark:border-purple-500/30 dark:bg-[#120A22]">
        <h1 className="font-display text-3xl font-bold text-purple-950 dark:text-purple-100">
          ZERO MERCY SCRIPTS
        </h1>
        <p className="mt-4 text-base leading-relaxed text-zinc-700 dark:text-purple-100/80">
          ZERO MERCY is a free Roblox scripting discovery platform built to make script browsing,
          game discovery, and executor information accessible in one place.
        </p>

        <h2 className="mt-8 font-display text-lg font-bold text-zinc-900 dark:text-white">
          Our Mission
        </h2>
        <ul className="mt-3 space-y-2.5 text-sm text-zinc-700 dark:text-purple-100/80">
          {mission.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-purple-600 dark:text-purple-300" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onBackHome}
          className="mt-8 h-10 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-5 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
        >
          Back to Library
        </button>
      </div>
    </section>
  );
}

export function FaqView() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const items = [
    {
      q: 'Where do scripts on ZERO MERCY come from?',
      a: 'ZERO MERCY indexes curated community submissions alongside synchronized ZERO MERCY Vault and ZERO MERCY Index channels, keeping original creators, thumbnails, and descriptions intact.',
    },
    {
      q: 'Is ZERO MERCY free to use?',
      a: 'Yes. All script browsing, copying, downloading, and executor directory access on ZERO MERCY is 100% free for everyone.',
    },
    {
      q: 'How often does the script library update?',
      a: 'ZERO MERCY continuously indexes new scripts and preserves original creators, thumbnails, and loadstrings for immediate copying.',
    },
    {
      q: 'How are executor safety and compatibility listed?',
      a: 'Executors list verified platform support, UNC/sUNC ratings, pricing, key system requirements, official developer links, and transparent Active/Updated/Patched status.',
    },
  ];

  return (
    <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-purple-950 dark:text-purple-100">
        Frequently Asked Questions
      </h1>
      <div className="mt-6 divide-y divide-purple-200/70 rounded-3xl border border-purple-200 bg-white px-6 shadow-md dark:divide-purple-500/20 dark:border-purple-500/25 dark:bg-[#120A22]">
        {items.map((item, i) => (
          <div key={item.q} className="py-4">
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === i ? null : i)}
              className="flex w-full cursor-pointer items-center justify-between gap-4 py-1 text-left text-sm font-bold text-zinc-900 dark:text-white"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  openIdx === i ? 'rotate-180 text-purple-500 dark:text-purple-300' : ''
                }`}
              />
            </button>
            {openIdx === i && (
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-purple-100/75">
                {item.a}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export function ContactView() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || !message.trim()) return;
    setSent(true);
  };

  return (
    <section className="mx-auto max-w-xl px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-purple-200 bg-white p-6 shadow-xl dark:border-purple-500/25 dark:bg-[#120A22] sm:p-8">
        <h1 className="font-display text-2xl font-bold text-purple-950 dark:text-purple-100">
          Contact ZERO MERCY
        </h1>
        <p className="mt-1.5 text-xs text-zinc-600 dark:text-purple-200/70">
          Reach out for creator attribution updates, removal requests, or executor listings.
        </p>

        {sent ? (
          <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-600 dark:text-emerald-400">
            Message recorded. Thank you for contacting ZERO MERCY.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name or handle"
              className="h-10 w-full rounded-xl border border-purple-200 bg-white px-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="h-10 w-full rounded-xl border border-purple-200 bg-white px-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
            />
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help?"
              className="w-full rounded-xl border border-purple-200 bg-white p-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
            />
            <button
              type="submit"
              className="h-10 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-5 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              Send Message
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

export function LegalView({ mode }: { mode: 'privacy' | 'terms' }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-purple-200 bg-white p-8 shadow-xl dark:border-purple-500/25 dark:bg-[#120A22]">
        <h1 className="font-display text-2xl font-bold text-purple-950 dark:text-purple-100">
          {mode === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
        </h1>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-purple-100/80">
          {mode === 'privacy' ? (
            <>
              <p>
                ZERO MERCY stores only the account details required to maintain your profile, saved
                scripts, likes, and theme preferences. Passwords are salted and hashed with scrypt
                and never stored in plaintext.
              </p>
              <p>
                External links to Roblox or official executor websites are subject to their
                respective privacy policies.
              </p>
            </>
          ) : (
            <>
              <p>
                ZERO MERCY acts as an informational discovery index for community-shared Roblox Lua
                scripts and executor metadata. Original creators and source links are preserved on
                every synchronized entry.
              </p>
              <p>
                Users are responsible for verifying compatibility and adhering to applicable
                platform rules before executing third-party code.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
