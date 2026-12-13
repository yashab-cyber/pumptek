import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/navbar';
export const metadata: Metadata = { title:{default:'PumpTek — Build Technology. Launch Culture.',template:'%s | PumpTek'},description:'The public collaboration network connecting technology developers and Pump.fun creators.',metadataBase:new URL(process.env.NEXT_PUBLIC_APP_URL??'http://localhost:3000') };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body className="min-h-screen antialiased"><Navbar/><main>{children}</main><footer className="mt-24 border-t border-white/5"><div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} PumpTek. Build technology. Launch culture.</span><span>Independent community platform · Not affiliated with Pump.fun</span></div></footer></body></html>; }
