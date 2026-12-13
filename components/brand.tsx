import Link from 'next/link';
import { Cpu } from 'lucide-react';

export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 font-black tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint/60 rounded-lg"
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint text-ink shadow-glow">
        <Cpu size={20} />
      </span>
      <span className="text-lg tracking-tight">
        PUMP<span className="text-mint">TEK</span>
      </span>
    </Link>
  );
}
