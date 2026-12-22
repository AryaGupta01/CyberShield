import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { AppProviders } from '@/components/providers/app-providers';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--cs-font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--cs-font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CyberShield — Enterprise Security Intelligence Platform',
  description: 'Collect. Detect. Investigate. Protect.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

