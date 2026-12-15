import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Brand } from '@/components/brand';
import {
  PUMPTEK_X_HANDLE,
  PUMPTEK_X_URL,
  XLogoIcon,
} from '@/components/profiles/x-account-link';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-panel/40">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="space-y-3">
            <Brand />
            <p className="max-w-xs text-xs leading-6 text-muted">
              Where technology meets crypto. PumpTek connects software builders
              with Pump.fun creators around transparent agreements and earned
              reputation.
            </p>
            <div className="pt-1">
              <a
                href={PUMPTEK_X_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Follow PumpTek on X (@${PUMPTEK_X_HANDLE})`}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-ink/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-mint/50 hover:text-mint"
              >
                <XLogoIcon size={13} />
                <span>@{PUMPTEK_X_HANDLE}</span>
                <ExternalLink size={11} />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Ecosystem
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>
                <Link href="/projects" className="hover:text-mint">
                  Project Marketplace
                </Link>
              </li>
              <li>
                <Link href="/developers" className="hover:text-mint">
                  Developer Directory
                </Link>
              </li>
              <li>
                <Link href="/creators" className="hover:text-mint">
                  Pump Creator Directory
                </Link>
              </li>
              <li>
                <Link href="/launches" className="hover:text-mint">
                  Assisted Launches
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Collaboration
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>
                <Link href="/collaborate" className="hover:text-mint">
                  How Agreements Work
                </Link>
              </li>
              <li>
                <Link href="/collaborations" className="hover:text-mint">
                  Collaboration Workspace
                </Link>
              </li>
              <li>
                <Link href="/community" className="hover:text-mint">
                  Community Discussions
                </Link>
              </li>
              <li>
                <Link href="/leaderboard" className="hover:text-mint">
                  Reputation Leaderboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Support & Legal
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>
                <Link href="/help" className="hover:text-mint">
                  Help Center & FAQ
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-mint">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-mint">
                  Terms of Service
                </Link>
              </li>
            </ul>
            <p className="mt-4 text-[11px] leading-5 text-muted">
              Non-custodial platform. PumpTek never requests private keys or
              seed phrases, never autonomously trades or deploys tokens, and
              never guarantees financial outcomes.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line/70 pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} PumpTek. Build technology. Launch
            culture.
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/help" className="hover:text-mint">
              Help
            </Link>
            <Link href="/privacy" className="hover:text-mint">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-mint">
              Terms
            </Link>
            <a
              href={PUMPTEK_X_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-mint"
            >
              <XLogoIcon size={12} />
              <span>@{PUMPTEK_X_HANDLE}</span>
            </a>
            <span>
              Independent Web3 ecosystem · Not affiliated with Pump.fun
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
