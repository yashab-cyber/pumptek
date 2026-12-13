import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
export function shortAddress(value?: string | null) { return value ? `${value.slice(0,4)}…${value.slice(-4)}` : 'Not connected'; }
