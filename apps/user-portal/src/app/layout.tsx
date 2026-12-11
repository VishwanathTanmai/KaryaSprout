import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { AuthModal } from '@/components/AuthModal';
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
  title: 'KaryaSprout — Show what you can build. Meet the people building next.',
  description:
    'Mobile-first Indian startup internship marketplace. Students apply with proof of work, founders reply in-app, and both share a live status timeline.',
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
        <AuthProvider>
          <LiquidSplashScreen />
          {children}
          <AuthModal />
          <CookieConsentBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
