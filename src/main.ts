import { readDevFlags } from './config';
import { GameApp } from './GameApp';
import { installViewportGuard } from './ui/viewport';

const flags = readDevFlags();
const root = document.getElementById('ui-root') as HTMLElement;
const app = new GameApp(root, flags);
installViewportGuard(() => app.refreshScale());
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
