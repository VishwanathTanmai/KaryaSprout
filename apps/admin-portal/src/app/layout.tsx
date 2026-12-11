import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AdminAuthProvider } from '@/components/AdminAuthProvider';
import { CookieConsentBanner } from '@/components/CookieConsentBanner';
import { LiquidSplashScreen } from '@/components/LiquidSplashScreen';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#07120D',
};

export const metadata: Metadata = {
  title: 'KaryaSprout — Founder & Campus Partner Portal',
  description:
    'One unified operations portal for Verified Startup Founders/Recruiters and College Campus Partners.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AdminAuthProvider>
          <LiquidSplashScreen />
          {children}
          <CookieConsentBanner />
        </AdminAuthProvider>
      </body>
    </html>
  );
}
