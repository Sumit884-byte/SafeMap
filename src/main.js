import 'leaflet/dist/leaflet.css';
import { app } from './app.js';
import { startShell } from './shell.js';
import { startSosPanel } from './sosPanel.js';
import { startCheckinWatcher } from './core/checkin.js';
import { resumeShare } from './core/share.js';
import { init as initApi, onApiChange } from './core/api.js';
import { startAutoSync } from './core/sync.js';
import { refreshServerEmergency } from './content/emergency.js';
import { migrateLegacyReports } from './core/legacy.js';

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; });

function boot() {
  migrateLegacyReports();
  app.init();
  startShell();
  startSosPanel();
  startCheckinWatcher();
  resumeShare();
  initApi().then(() => refreshServerEmergency());
  startAutoSync(onApiChange);
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Offline support could not be enabled:', e));
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
