import type { CapacitorConfig } from '@capacitor/cli';

/**
 * KaryaSprout candidate Android app.
 *
 * The app loads the KaryaSprout user portal. Set KS_APP_URL before `npx cap sync android`
 * to point the app at a different server:
 *   - Android emulator (default): http://10.0.2.2:3000   (10.0.2.2 = your PC's localhost)
 *   - Physical phone on same Wi-Fi: http://<your-PC-LAN-IP>:3000
 *   - Production: https://app.karyasprout.in
 */
const appUrl = (process.env.KS_APP_URL || 'https://karyasprout-user.vercel.app').replace(/\/$/, '');
const isHttp = appUrl.startsWith('http://');
const appHost = new URL(appUrl).hostname;

const config: CapacitorConfig = {
  appId: 'in.karyasprout.app',
  appName: 'KaryaSprout',
  webDir: 'www',
  server: {
    url: appUrl,
    cleartext: isHttp,
    androidScheme: isHttp ? 'http' : 'https',
    errorPath: 'offline.html',
    allowNavigation: Array.from(
      new Set([appHost, '10.0.2.2', 'localhost', '*.karyasprout.in', 'karyasprout.firebaseapp.com'])
    ),
  },
  android: {
    allowMixedContent: isHttp,
    backgroundColor: '#07120D',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 300,
      launchAutoHide: true,
      backgroundColor: '#07120D',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#07120D',
      overlaysWebView: false,
    },
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
