import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.saifalsaad.deadwall',
  appName: 'DEADWALL',
  webDir: 'dist',
  backgroundColor: '#05060b',
  android: {
    allowMixedContent: false,
    backgroundColor: '#05060b',
  },
};

export default config;
