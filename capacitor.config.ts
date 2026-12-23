import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'uno.kyron.app',
  appName: 'Kyron',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
