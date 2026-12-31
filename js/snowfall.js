function createSnowflakeSprite(size, branches = 6, style = 'crystal') {
  const pad = Math.ceil(size * 0.45);
  const canvas = document.createElement('canvas');
  canvas.width = (size + pad) * 2;
  canvas.height = (size + pad) * 2;

  const ctx = canvas.getContext('2d');
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(186, 230, 253, 0.7)';
  ctx.shadowBlur = Math.max(2, size * 0.25);

  const arm = size;
  const lineWidth = Math.max(1, size * 0.16);
  ctx.lineWidth = lineWidth;

  for (let i = 0; i < branches; i++) {
    ctx.save();
    ctx.rotate((Math.PI * 2 * i) / branches);

    // Главный луч
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -arm);
    ctx.stroke();

    if (style === 'crystal') {
      // Нижние ветки
      ctx.beginPath();
      ctx.moveTo(0, -arm * 0.42);
      ctx.lineTo(-arm * 0.28, -arm * 0.68);
      ctx.moveTo(0, -arm * 0.42);
      ctx.lineTo(arm * 0.28, -arm * 0.68);
      ctx.stroke();

      // Верхние ветки
      ctx.beginPath();
      ctx.moveTo(0, -arm * 0.72);
      ctx.lineTo(-arm * 0.18, -arm * 0.9);
      ctx.moveTo(0, -arm * 0.72);
      ctx.lineTo(arm * 0.18, -arm * 0.9);
      ctx.stroke();
    } else {
      // Лёгкий вариант для мелких снежинок
      ctx.beginPath();
      ctx.moveTo(0, -arm * 0.55);
      ctx.lineTo(-arm * 0.22, -arm * 0.78);
      ctx.moveTo(0, -arm * 0.55);
      ctx.lineTo(arm * 0.22, -arm * 0.78);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Центр
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, lineWidth * 0.8), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return canvas;
}

function initHeaderSnow(headerId = 'appHeader', canvasId = 'headerSnowCanvas') {
  const header = document.getElementById(headerId) || document.getElementById(canvasId)?.closest('header');
  const canvas = document.getElementById(canvasId);
  if (!header || !canvas) return;

  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sprites = [
    createSnowflakeSprite(4.5, 6, 'mini'),
    createSnowflakeSprite(7.5, 6, 'crystal'),
    createSnowflakeSprite(10.5, 6, 'crystal')
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let flakes = [];
  let rafId = null;

  function createFlake(randomY = true) {
    const spriteIndex = Math.floor(Math.random() * sprites.length);
    const depth = 0.55 + spriteIndex * 0.28;
    return {
      sprite: sprites[spriteIndex],
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -18,
      vy: (0.28 + Math.random() * 0.45) * depth,
      vx: (-0.2 + Math.random() * 0.4) * depth,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.018,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.008 + Math.random() * 0.014,
      alpha: 0.35 + depth * 0.35
    };
  }

  function resize() {
    const rect = header.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(42, Math.max(14, Math.floor((width * height) / 7000)));
    flakes = Array.from({ length: count }, () => createFlake(true));
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);

    for (const f of flakes) {
      f.driftPhase += f.driftSpeed;
      f.angle += f.spin;
      f.x += f.vx + Math.sin(f.driftPhase) * 0.22;
      f.y += f.vy;

      if (f.y > height + 20) {
        Object.assign(f, createFlake(false));
      }
      if (f.x > width + 20) f.x = -20;
      if (f.x < -20) f.x = width + 20;

      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.drawImage(f.sprite, -f.sprite.width / 2, -f.sprite.height / 2);
      ctx.restore();
    }

    rafId = requestAnimationFrame(tick);
  }

  resize();
  tick();

  const ro = new ResizeObserver(resize);
  ro.observe(header);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !rafId) {
      tick();
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initHeaderSnow('appHeader', 'headerSnowCanvas');
});