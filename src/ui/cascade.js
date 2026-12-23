// La cascade de cartes rebondissantes, laissant leur traînée comme il se doit.
import { faceSVG } from './cardart.js';
import { $, h, reduced } from './dom.js';

export function cascade() {
  const cv = h('canvas.cascade'), desk = $('#pc');
  desk.append(cv);
  const k = Math.min(devicePixelRatio || 1, 2), W = cv.width = desk.clientWidth * k, H = cv.height = desk.clientHeight * k, g = cv.getContext('2d');
  const w = Math.min(71, W / k / 6) * k, ht = w * 100 / 71;
  const imgs = []; for (let r = 12; r >= 0; r--) for (const s of ['s', 'h', 'c', 'd']) { const i = new Image(); i.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(faceSVG({ r, s }).replace('<svg', `<svg font-family="Verdana,sans-serif" xmlns="http://www.w3.org/2000/svg" width="${Math.round(w)}" height="${Math.round(ht)}"`)); imgs.push(i); }
  let live = true, n = 0, cur = null, last = 0;
  if (reduced()) return () => cv.remove();
  const spawn = () => { cur = { img: imgs[n++ % 52], x: W * (0.12 + 0.25 * (n % 4)), y: H * 0.06, vx: (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 4.2) * k, vy: -Math.random() * 3 * k }; };
  const step = t => {
    if (!live) return;
    const m = Math.min(3, Math.max(1, Math.round((t - last) / 9))); last = t;
    for (let j = 0; j < m; j++) {
      if (!cur) spawn();
      cur.x += cur.vx; cur.y += cur.vy; cur.vy += 0.55 * k;
      if (cur.y + ht > H) { cur.y = H - ht; cur.vy *= -0.8; }
      if (cur.img.complete && cur.img.naturalWidth) g.drawImage(cur.img, cur.x, cur.y, w, ht);
      if (cur.x < -w || cur.x > W) cur = null;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return () => { live = false; cv.remove(); };
}
