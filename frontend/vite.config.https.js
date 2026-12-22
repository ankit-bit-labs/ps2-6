import { defineConfig, mergeConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import baseConfig from './vite.config.js';

// `npm run dev:https` — self-signed HTTPS so browser geolocation works on
// non-localhost origins (e.g. http://<LAN-IP>:3000 cannot use geolocation;
// https://<LAN-IP>:5173 can, after accepting the cert warning).
export default mergeConfig(
  baseConfig,
  defineConfig({ plugins: [basicSsl()] })
);
