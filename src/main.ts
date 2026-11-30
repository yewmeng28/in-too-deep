import { readDevFlags } from './config';
import { GameApp } from './GameApp';

const flags = readDevFlags();
const root = document.getElementById('ui-root') as HTMLElement;
const app = new GameApp(root, flags);
app.mountGame(document.getElementById('game') as HTMLElement);

if (flags.debug || import.meta.env.DEV) {
  (window as unknown as { __fishing?: unknown }).__fishing = {
    app,
    get session() {
      return app.session;
    },
    get scene() {
      return app.scene;
    },
  };
}
