import { AudioManager } from './audio';
import { GameEngine } from './game/GameEngine';
import { setLanguage } from './i18n';
import { PlatformStorage } from './platform';
import { UIManager } from './ui/UIManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;

  const storage = new PlatformStorage();
  const audio = new AudioManager(storage.data.settings);
  const ui = new UIManager(uiRoot, storage, audio);

  const engine = new GameEngine(canvas, storage, audio, {
    onScreenChange: (screen) => ui.onScreenChange(screen),
    onHudUpdate: () => ui.updateHud(),
    onToast: (msg) => ui.showToast(msg),
    onCinematicCaption: (key) => ui.onCinematicCaption(key),
    onTutorialStep: (step) => ui.onTutorialStep(step),
    onGameOver: (stats) => ui.onGameOver(stats),
  });

  ui.attachEngine(engine);

  // Hydrate persistent save asynchronously without blocking initial render
  await storage.init();
  setLanguage(storage.data.settings.language);
  audio.applySettings(storage.data.settings);
  engine.applyGraphicsQuality(storage.data.settings.graphicsQuality);
  engine.syncCharacterModel();
  ui.renderMenu();
}

void bootstrap();
