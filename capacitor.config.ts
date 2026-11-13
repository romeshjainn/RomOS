import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.romos.workspace',
  appName: 'RomOS',
  webDir: 'dist',
  server: process.env.CAP_LIVE_URL
    ? { url: process.env.CAP_LIVE_URL, cleartext: true }
    : { androidScheme: 'https' },
  plugins: {
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover', style: 'LIGHT' },
  },
};

export default config;
