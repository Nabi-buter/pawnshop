import './style.css';
import { App } from './ui/app';

const root = document.getElementById('app')!;
// wait for the pixel font so the first frame of text doesn't jump
document.fonts.load('16px Galmuri11').finally(() => {
  const app = new App(root);
  (window as unknown as { __app: App }).__app = app;
});
