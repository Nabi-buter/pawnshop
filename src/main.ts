import './style.css';
import { App } from './ui/app';
import { installSkin } from './ui/skin';
import { makeItem } from './game/valuation';
import { globalRng } from './engine/rng';

const root = document.getElementById('app')!;
installSkin();
// wait for the pixel fonts so the first frame of text doesn't jump
Promise.all(['24px Galmuri11', '700 24px Galmuri11', '20px Galmuri9', '16px Galmuri7'].map((f) => document.fonts.load(f).catch(() => null))).finally(() => {
  const app = new App(root);
  (window as unknown as { __app: App }).__app = app;
  if (import.meta.env.DEV) (window as unknown as { __mk: unknown }).__mk = (id: string) => makeItem(id, globalRng, { night: 1 });
});
