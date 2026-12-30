import '@fontsource-variable/public-sans';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Shell } from '@/components/shell';
export const metadata: Metadata = { title: 'Sourceline | Submission triage for Tarnfield', description: 'Prepares each commercial insurance submission for an underwriter, with every figure linked to where it came from.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en"><body><Shell>{children}</Shell></body></html>; }
