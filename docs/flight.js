// The rocket can leave its logo and fly over the page.
(() => {
  const pad = document.querySelector('.launch-pad');
  const code = document.getElementById('launch-code');
  const logo = pad.querySelector('.logo');
  const rocket = document.getElementById('rocket');
  const flight = document.getElementById('flight');
  const ship = document.getElementById('ship');
  const land = document.getElementById('land');
  const trail = flight.querySelector('canvas');
  const ctx = trail.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const keys = new Set();
  const directions = {
    arrowright: [1, 0], d: [1, 0], arrowleft: [-1, 0], a: [-1, 0],
    arrowdown: [0, 1], s: [0, 1], arrowup: [0, -1], w: [0, -1]
  };
  const sparks = [];
  let x, y, vx, vy, angle, size, width, height, frame, last, clearHint, drag;

  // Give a single hint, then let hover, focus and typing reveal it again.
  setTimeout(() => {
    if (flight.hidden) pad.classList.add('tease');
    setTimeout(() => pad.classList.remove('tease'), 7500);
  }, 3500);

  function enter(value) {
    clearTimeout(clearHint);
    // Keep only a matching prefix, never a log of what the visitor typed.
    let prefix = value.toLowerCase();
    while (prefix && !'launch'.startsWith(prefix)) prefix = prefix.slice(1);
    code.value = prefix;
    pad.classList.toggle('typing', !!prefix);
    if (prefix === 'launch') takeOff();
    else if (prefix && document.activeElement !== code) {
      clearHint = setTimeout(() => enter(''), 4000);
    }
  }

  // A real input lets a tap on the logo open the phone keyboard.
  code.addEventListener('input', e => {
    if (!e.isComposing || code.value.toLowerCase() === 'launch') enter(code.value);
  });
  code.addEventListener('compositionend', () => enter(code.value));
  code.addEventListener('blur', () => enter(''));
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing) return;
    if (e.key === 'Escape') {
      if (!flight.hidden) dock();
      else { enter(''); code.blur(); }
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.isContentEditable ||
        e.target.closest?.('input, textarea, select, [role="textbox"]')) return;
    const key = e.key.toLowerCase();
    if (flight.hidden) {
      if (key === 'backspace') enter(code.value.slice(0, -1));
      else if (!e.repeat && key.length === 1 && (code.value || key === 'l')) enter(code.value + key);
    } else if (Object.hasOwn(directions, key)) {
      e.preventDefault();
      // A quick tap may begin and end between two animation frames.
      if (!keys.has(key)) {
        vx += directions[key][0] * 110;
        vy += directions[key][1] * 110;
      }
      keys.add(key);
      wake();
    }
  });
  document.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => {
    keys.clear();
    drag = null;
    vx = vy = 0;
    enter('');
  });

  ship.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    ship.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    wake();
  });
  ship.addEventListener('pointermove', e => {
    if (drag && drag.id === e.pointerId) {
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  ship.addEventListener('lostpointercapture', () => { drag = null; });
  land.addEventListener('click', dock);

  function resize() {
    if (flight.hidden) return;
    width = flight.clientWidth;
    height = flight.clientHeight;
    size = ship.clientWidth;
    trail.width = width;
    trail.height = height;
    wake();
  }
  window.addEventListener('resize', resize);

  function takeOff() {
    const start = logo.getBoundingClientRect();
    code.blur();
    code.disabled = true;
    code.value = '';
    pad.classList.remove('typing', 'tease');
    document.body.classList.add('in-flight');
    flight.hidden = false;
    ship.append(rocket);
    resize();
    x = width / 2;
    y = start.top > 0 && start.bottom < height ? start.top + start.height / 2 : height / 2;
    vx = reduced.matches ? 0 : Math.min(960, width * 1.5);
    vy = reduced.matches ? 0 : -600;
    angle = 0;
    placeShip();
  }

  function dock() {
    cancelAnimationFrame(frame);
    frame = 0;
    keys.clear();
    drag = null;
    sparks.length = 0;
    trail.width = 0;
    logo.append(rocket);
    flight.hidden = true;
    code.disabled = false;
    document.body.classList.remove('in-flight');
  }

  function exhaust(dt, speed) {
    if (!ctx || (speed <= 30 && !sparks.length)) return;
    ctx.clearRect(0, 0, width, height);
    if (speed > 30 && !reduced.matches) {
      const dx = Math.sin(angle), dy = -Math.cos(angle);
      const spread = Math.random() * 70 - 35;
      sparks.push({
        x: x - dx * size * .32, y: y - dy * size * .32,
        vx: -dx * 130 + dy * spread, vy: -dy * 130 - dx * spread,
        life: 1, radius: 1 + Math.random() * 3
      });
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt * 2.6;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = s.life;
      ctx.fillStyle = s.life > .7 ? '#ffe169' : s.life > .35 ? '#ff735b' : '#bd83ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * s.life, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(fly);
  }

  function placeShip() {
    ship.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px) rotate(${angle}rad)`;
  }

  function fly(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000));
    last = now;
    let dx = 0, dy = 0;
    for (const key of keys) {
      dx += directions[key][0];
      dy += directions[key][1];
    }
    if (drag) { dx = drag.x - x; dy = drag.y - y; }
    const limit = drag ? 780 : Math.min(470, width * .85);
    const scale = limit / Math.max(drag ? 55 : 1, Math.hypot(dx, dy));
    const response = 1 - Math.exp(-(drag ? 30 : 8) * dt);
    vx += (dx * scale - vx) * response;
    vy += (dy * scale - vy) * response;
    const speed = Math.hypot(vx, vy);
    if (speed > 5) {
      const turn = Math.atan2(vx, -vy) - angle;
      angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * dt));
    }
    const edge = size * .4;
    x = Math.max(edge, Math.min(width - edge, x + vx * dt));
    const nextY = y + vy * dt;
    y = Math.max(edge, Math.min(height - edge - 76, nextY));
    // Pass vertical thrust on to the page once the ship reaches the edge.
    if (dy && nextY !== y) window.scrollBy({ top: nextY - y, behavior: 'instant' });
    placeShip();
    exhaust(dt, speed);
    frame = drag || keys.size || speed > .5 || sparks.length ? requestAnimationFrame(fly) : 0;
  }
})();
