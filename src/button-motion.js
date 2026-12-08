// Tilt, specular light and particles from Uniter's experiment card.
const darkParticleColors = [
  "oklch(80% .15 225)",
  "oklch(78% .18 280)",
  "oklch(83% .15 310)",
  "oklch(88% .11 190)",
  "oklch(92% .07 275)",
];
const lightParticleTokens = [
  "--site-particle-indigo",
  "--site-particle-blue",
  "--site-particle-violet",
  "--site-particle-cyan",
  "--site-particle-lilac",
];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const neutral = {
  tiltX: 0, tiltY: 0, lift: 0, glow: 0, x: 50, y: 50,
  pullX: 0, pullY: 0, stretchX: 0, stretchY: 0,
};

function applyMotion(model) {
  const { tiltX, tiltY, lift, glow, x, y, pullX, pullY, stretchX, stretchY } = model.current;
  const style = model.surface.style;
  style.setProperty("--site-accent-tilt-x", `${tiltX.toFixed(3)}deg`);
  style.setProperty("--site-accent-tilt-y", `${tiltY.toFixed(3)}deg`);
  style.setProperty("--site-accent-lift", `${lift.toFixed(3)}px`);
  style.setProperty("--site-accent-glow", glow.toFixed(4));
  style.setProperty("--site-accent-shine-x", `${x.toFixed(2)}%`);
  style.setProperty("--site-accent-shine-y", `${y.toFixed(2)}%`);
  style.setProperty("--site-accent-pull-x", `${pullX.toFixed(3)}px`);
  style.setProperty("--site-accent-pull-y", `${pullY.toFixed(3)}px`);
  style.setProperty("--site-accent-scale-x", (1 + stretchX / 100).toFixed(4));
  style.setProperty("--site-accent-scale-y", (1 + stretchY / 100).toFixed(4));
}

function drawParticle(ctx, particle, bounds, elapsed, viewport, lightColors) {
  const age = clamp(elapsed / particle.life);
  const seconds = elapsed / 1000;
  const x =
    bounds.left +
    particle.u * bounds.width +
    particle.vx * seconds +
    Math.sin(seconds * 2.2 + particle.phase) * 10 * age;
  const y =
    bounds.bottom +
    particle.y -
    (bounds.height + 75 + particle.vy) * (1 - (1 - age) ** 1.25);
  const edge = smooth(
    Math.min(x, viewport.width - x, y, viewport.height - y) / 15,
  );
  const alpha =
    smooth(age / 0.16) *
    (1 - smooth((age - 0.32) / 0.68)) *
    edge *
    (0.76 + 0.2 * Math.sin(seconds * 4 + particle.phase));
  if (alpha < 0.005) return;

  const color = (lightColors || darkParticleColors)[particle.tint];
  const radius = particle.radius * (1 - 0.36 * age) * (lightColors ? 0.76 : 1);
  if (!lightColors) {
    const halo = radius * 5.5;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, halo);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.22, color);
    gradient.addColorStop(1, "transparent");
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = gradient;
    ctx.fillRect(x - halo, y - halo, halo * 2, halo * 2);
  }
  if (!particle.star || !lightColors) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!particle.star) return;

  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = lightColors ? color : "oklch(97% .035 260)";
  const tip = radius * (lightColors ? 3.1 : 3.6);
  const curve = radius * 0.48;
  ctx.beginPath();
  ctx.moveTo(x, y - tip);
  ctx.quadraticCurveTo(x + curve, y - curve, x + tip * 0.65, y);
  ctx.quadraticCurveTo(x + curve, y + curve, x, y + tip);
  ctx.quadraticCurveTo(x - curve, y + curve, x - tip * 0.65, y);
  ctx.quadraticCurveTo(x - curve, y - curve, x, y - tip);
  ctx.fill();
}

export function attachButtonMotion(buttons) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const models = Array.from(buttons, (button) => ({
    button,
    surface: button.querySelector(".site-accent-button__surface"),
    inside: false,
    visible: true,
    current: { ...neutral },
    target: { ...neutral },
    radius:
      Number.parseFloat(getComputedStyle(button).borderTopLeftRadius) || 12,
    pointerX: 0.5,
    lastSpawn: 0,
  }));
  let canvas;
  let ctx;
  let frame = 0;
  let lastFrame = 0;
  let viewport;
  let particles = [];
  let lightParticleColors;

  const allowed = () =>
    finePointer.matches && !reduced.matches && !document.hidden;

  function resize() {
    if (!ctx) return;
    const { innerWidth: width, innerHeight: height } = window;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    viewport = { width, height };
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }

  function spawn(model, bounds, now, count) {
    if (!ctx || bounds.width < 10) return;
    const spread = Math.min(bounds.width * 0.32, 120);
    for (let i = 0; i < count && particles.length < 110; i++) {
      const x = clamp(
        model.pointerX * bounds.width + (Math.random() - 0.5) * spread * 2,
        5,
        bounds.width - 5,
      );
      particles.push({
        model,
        u: x / bounds.width,
        y: -8 + Math.random() * 4,
        vx: (Math.random() - 0.5) * 70,
        vy: 24 + Math.random() * 35,
        radius: 0.65 + Math.random() * 1.4,
        life: 1500 + Math.random() * 1200,
        born: now,
        tint: Math.floor(Math.random() * darkParticleColors.length),
        phase: Math.random() * Math.PI * 2,
        star: Math.random() < 0.23,
      });
    }
  }

  function paint(now, bounds) {
    if (!ctx) return;
    const isLight = document.documentElement.dataset.theme === "light";
    if (isLight && !lightParticleColors) {
      const style = getComputedStyle(canvas);
      lightParticleColors = lightParticleTokens.map((token) => style.getPropertyValue(token).trim());
    }
    ctx.clearRect(0, 0, viewport.width, viewport.height);
    particles = particles.filter(
      ({ born, life, model }) => now - born < life && model.visible,
    );
    for (const particle of particles) {
      drawParticle(
        ctx,
        particle,
        bounds.get(particle.model),
        now - particle.born,
        viewport,
        isLight ? lightParticleColors : null,
      );
    }
    // The particles rise behind the controls, even though the canvas sits above the page.
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000";
    for (const [model, rect] of bounds) {
      if (!rect.width || !rect.height) continue;
      ctx.beginPath();
      if (ctx.roundRect)
        ctx.roundRect(
          rect.left,
          rect.top,
          rect.width,
          rect.height,
          model.radius,
        );
      else ctx.rect(rect.left, rect.top, rect.width, rect.height);
      ctx.fill();
    }
    ctx.restore();
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = lastFrame = 0;
    particles = [];
    for (const model of models) {
      model.inside = false;
      model.current = { ...neutral };
      model.target = { ...neutral };
      applyMotion(model);
    }
    if (ctx) ctx.clearRect(0, 0, viewport.width, viewport.height);
    if (canvas) canvas.hidden = true;
  }

  function tick(now) {
    frame = 0;
    if (!allowed()) {
      reset();
      return;
    }
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 1 / 60;
    lastFrame = now;
    let moving = false;
    for (const model of models) {
      const ease = 1 - Math.exp(-dt / (model.inside ? 0.1 : 0.18));
      let changed = false;
      for (const key of Object.keys(neutral)) {
        const delta = model.target[key] - model.current[key];
        if (delta === 0) continue;
        changed = true;
        model.current[key] += Math.abs(delta) < 0.005 ? delta : delta * ease;
      }
      if (changed) applyMotion(model);
      moving ||= changed || model.inside;
    }

    if (ctx) {
      const bounds = new Map(
        models
          .filter((model) => model.visible)
          .map((model) => [model, model.surface.getBoundingClientRect()]),
      );
      for (const [model, rect] of bounds) {
        if (model.inside && now - model.lastSpawn > 65) {
          spawn(model, rect, now, Math.random() > 0.55 ? 2 : 1);
          model.lastSpawn = now;
        }
      }
      paint(now, bounds);
    }

    if (moving || particles.length) frame = requestAnimationFrame(tick);
    else {
      if (canvas) canvas.hidden = true;
      lastFrame = 0;
    }
  }

  function rest(model) {
    model.inside = false;
    Object.assign(model.target, neutral);
  }

  function move(model, event) {
    if (event.pointerType === "touch" || !allowed() || !model.visible) return;
    const bounds = model.button.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = clamp((event.clientX - bounds.left) / bounds.width);
    const y = clamp((event.clientY - bounds.top) / bounds.height);
    const directionX = x * 2 - 1;
    const directionY = y * 2 - 1;
    model.pointerX = x;
    Object.assign(model.target, {
      tiltX: (0.5 - y) * 9,
      tiltY: (x - 0.5) * 9,
      lift: -2.5,
      glow: 1,
      x: x * 100,
      y: y * 100,
      pullX: directionX * 7,
      pullY: directionY * 6,
      stretchX: Math.abs(directionX) * 6.5,
      stretchY: Math.abs(directionY) * 9,
    });
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "site-button-particles";
      canvas.setAttribute("aria-hidden", "true");
      canvas.hidden = true;
      document.body.append(canvas);
      ctx = canvas.getContext("2d");
      resize();
    }
    if (!model.inside) {
      model.inside = true;
      model.lastSpawn = performance.now();
      spawn(model, bounds, model.lastSpawn, 8);
    }
    if (!frame) {
      if (ctx) canvas.hidden = false;
      frame = requestAnimationFrame(tick);
    }
  }

  const modelsByButton = new Map(models.map((model) => [model.button, model]));
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const model = modelsByButton.get(entry.target);
      model.visible = entry.isIntersecting;
      if (!model.visible) rest(model);
    }
  });
  for (const model of models) {
    const update = (event) => move(model, event);
    const leave = () => rest(model);
    model.button.addEventListener("pointerenter", update, options);
    model.button.addEventListener("pointermove", update, options);
    model.button.addEventListener("pointerleave", leave, options);
    model.button.addEventListener("pointercancel", leave, options);
    observer.observe(model.button);
  }
  window.addEventListener("resize", resize, options);
  document.addEventListener("visibilitychange", reset, options);
  finePointer.addEventListener("change", reset, options);
  reduced.addEventListener("change", reset, options);
  return () => {
    reset();
    listeners.abort();
    observer.disconnect();
    canvas?.remove();
  };
}
