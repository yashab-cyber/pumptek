import Image from 'next/image';
import Link from 'next/link';

export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 font-black tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint/60 rounded-lg"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center">
        <Image
          src="/images/file_00000000480c821180d2c3b15de5f1df.png"
          alt="PumpTek logo"
          width={1293}
          height={1217}
          sizes="48px"
          priority
          className="h-full w-full object-contain select-none"
        />
      </span>
      <span className="text-lg tracking-tight">
        PUMP<span className="text-mint">TEK</span>
      </span>
    </Link>
  );
}
