// Small reproducible cross-camera experiment. Never writes to the vehicle model.
'use strict';
const Vision = (() => {
  function features(pixels) {
    // Same three subregions as train_camera.py. Each square is sampled at stride 2.
    if (pixels.length !== 384 * 279 * 4) throw new TypeError('Expected a 384 × 279 RGBA image');
    const f = [];
    const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
    const sd = (xs) => {
      const m = mean(xs);
      return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
    };
    for (const [top, left, right] of [
      [40, 0, 384],
      [135, 0, 384],
      [40, 90, 294],
    ]) {
      const cols = (right - left) / 2;
      const y = [],
        s = [],
        rb = [];
      for (let row = top; row < 279; row += 2)
        for (let col = left; col < right; col += 2) {
          const i = (384 * row + col) * 4;
          const r = pixels[i] / 255,
            g = pixels[i + 1] / 255,
            b = pixels[i + 2] / 255;
          y.push(0.299 * r + 0.587 * g + 0.114 * b);
          s.push(Math.max(r, g, b) - Math.min(r, g, b));
          rb.push(Math.abs(r - b));
        }
      f.push(mean(y), sd(y), mean(s), sd(s), mean(rb));
      for (const cut of [0.06, 0.18, 0.36, 0.56, 0.75, 0.9])
        f.push(y.filter((v) => v < cut).length / y.length);
      for (const t of [1, 4, 12]) {
        const dx = [],
          dy = [];
        for (let i = t * cols; i < y.length; i++) {
          if (i % cols < t) continue;
          dx.push(Math.abs(y[i] - y[i - t]));
          dy.push(Math.abs(y[i] - y[i - t * cols]));
        }
        f.push(
          mean(dx),
          mean(dy),
          sd(dx),
          sd(dy),
          dx.filter((v) => v > 0.15).length / dx.length,
          dy.filter((v) => v > 0.15).length / dy.length,
          mean(dx) / (mean(dy) + 0.001),
        );
      }
    }
    return f;
  }
  function score(x, model) {
    if (x.length !== model.w.length || !x.every(Number.isFinite)) throw new Error('Invalid feature vector');
    const z = model.w.reduce((s, w, i) => s + x[i] * w, model.b);
    return 1 / (1 + Math.exp(-z));
  }
  function classify(canvas, img, model, archive = false) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const w = img.naturalWidth,
      h = img.naturalHeight;
    if (w < 384 || h < 279) throw new Error('Choose a larger, unobstructed road scene (at least 384 × 279).');
    if (archive) {
      ctx.drawImage(img, Math.floor(w / 2) - 213, 112, 426, 320, 0, 0, 426, 320);
    } else {
      const scale = Math.min(w / 426, h / 320);
      ctx.drawImage(
        img,
        (w - scale * 426) / 2,
        (h - scale * 320) / 2,
        426 * scale,
        320 * scale,
        0,
        0,
        426,
        320,
      );
    }
    return score(features(ctx.getImageData(21, 32, 384, 279).data), model);
  }
  return { features, score, classify };
})();
if (typeof module !== 'undefined') module.exports = Vision;
