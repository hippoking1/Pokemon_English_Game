import './styles/tokens.css';
import './styles/layout.css';
import './styles/battle.css';

import { SoundEngine } from './audio/sound-engine';
import { pwaManager } from './pwa/pwa-manager';
import { syncUpdateBanner } from './pwa/pwa-ui';
import { createRepository } from './storage/repository';
import { AppController } from './ui/app-controller';
import { initThemeSync } from './ui/theme-manager';

initThemeSync();
pwaManager.init();
const dismissedUpdateBuild = { value: null as string | null };
pwaManager.subscribe(() => {
  syncUpdateBanner(pwaManager, dismissedUpdateBuild);
});
SoundEngine.prewarmSpeech();

const root = document.getElementById('app');
if (root) {
  const repo = createRepository();
  const controller = new AppController(root, repo);
  void controller.start();
}
