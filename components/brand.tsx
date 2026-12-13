import Link from 'next/link';
import { Cpu } from 'lucide-react';
export function Brand() { return <Link href="/" className="flex items-center gap-2 font-black tracking-tight text-white"><span className="grid h-9 w-9 place-items-center rounded-xl bg-mint text-ink"><Cpu size={21}/></span><span className="text-lg">PUMP<span className="text-mint">TEK</span></span></Link>; }
