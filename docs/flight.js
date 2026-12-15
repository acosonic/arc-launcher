// The rocket can leave its logo and fly over the page.
(() => {
  const pad = document.querySelector('.launch-pad');
  const code = document.getElementById('launch-code');
  const logo = pad.querySelector('.logo');
  const rocket = document.getElementById('rocket');
  const flight = document.getElementById('flight');
  const ship = document.getElementById('ship');
  const land = document.getElementById('land');
  const fire = document.getElementById('fire');
  const score = document.getElementById('flight-score');
  const trail = flight.querySelector('canvas');
  const ctx = trail.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const keys = new Set();
  const directions = {
    arrowright: [1, 0], d: [1, 0], arrowleft: [-1, 0], a: [-1, 0],
    arrowdown: [0, 1], s: [0, 1], arrowup: [0, -1], w: [0, -1]
  };
  const sparks = [];
  const shots = [];
  const hits = [];
  let points = 0, spaceHeld = false, firePointer = null, nextShot = 0;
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
    } else if (key === ' ' && !e.target.closest?.('button:not(#fire), [role="button"]')) {
      e.preventDefault();
      if (!e.repeat) {
        spaceHeld = true;
        shoot(performance.now());
      }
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
  document.addEventListener('keyup', e => {
    if (e.key === ' ') spaceHeld = false;
    keys.delete(e.key.toLowerCase());
  });
  function releaseControls() {
    keys.clear();
    drag = null;
    spaceHeld = false;
    firePointer = null;
    vx = vy = 0;
  }
  window.addEventListener('blur', () => { releaseControls(); enter(''); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseControls(); });

  ship.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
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
  ship.addEventListener('lostpointercapture', e => {
    if (drag && drag.id === e.pointerId) drag = null;
  });

  // Capture the fire button separately so a second finger can steer.
  fire.addEventListener('pointerdown', e => {
    if (firePointer !== null || e.button !== 0) return;
    fire.setPointerCapture(e.pointerId);
    firePointer = e.pointerId;
    shoot(performance.now());
  });
  fire.addEventListener('lostpointercapture', e => {
    if (firePointer === e.pointerId) firePointer = null;
  });
  fire.addEventListener('contextmenu', e => e.preventDefault());
  fire.addEventListener('click', e => {
    if (e.detail === 0) shoot(performance.now()); // keyboard or assistive technology
  });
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
    releaseControls();
    document.querySelectorAll('.flight-hit').forEach(el => el.classList.remove('flight-hit'));
    shots.length = hits.length = 0;
    points = nextShot = 0;
    score.textContent = '0 pts';
    sparks.length = 0;
    trail.width = 0;
    logo.append(rocket);
    flight.hidden = true;
    code.disabled = false;
    document.body.classList.remove('in-flight');
  }

  function shoot(now) {
    if (!ctx || flight.hidden || now < nextShot) return;
    nextShot = now + 165;
    const dx = Math.sin(angle), dy = -Math.cos(angle);
    const nose = size * .31;
    shots.push({ x: x + dx * nose, y: y + dy * nose, dx, dy, wrapped: false });
    wake();
  }

  // Only visible content is fair game. Never remove nodes or rebuild the
  // page: the demo, inputs and music keep their state when the ship lands.
  const targets = [
    'header a', 'h1 > *:not(br)', '.lead', '.under', '.btn', '.stats > div',
    '.dm-badge', '.dm-card', '.dm-chip', '.dm-shot', '.dm-gcov', '.dm-gtitle', '.dm-gdesc',
    'h2', '.sub', '.card', 'figure', '.phone', '.android li', '.note', 'tr', 'footer a'
  ].join(',');
  const colors = ['#fff6bd', '#ffad62', '#ff6d9a', '#bd91ff', '#60edff'];

  function hit(px, py) {
    let surface = document.elementFromPoint(px, py);
    if (ship.contains(surface)) {
      surface = document.elementsFromPoint(px, py).find(el => !ship.contains(el));
    }
    const target = surface?.closest(targets);
    if (!target) return false;
    // Wide text blocks have empty margins. Only their printed lines count.
    let rect;
    if (target.matches('h2, p')) {
      const text = document.createRange();
      text.selectNodeContents(target);
      rect = Array.from(text.getClientRects()).find(r =>
        r.left <= px && px <= r.right && r.top <= py && py <= r.bottom);
      if (!rect) return false;
    } else {
      rect = target.getBoundingClientRect();
    }
    target.classList.add('flight-hit');
    points += 100;
    score.textContent = points + ' pts';

    const pixels = [];
    if (!reduced.matches) {
      for (let i = 0; i < 32; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 220;
        pixels.push({
          x: i % 2 ? px : rect.left + Math.random() * rect.width,
          y: i % 2 ? py : rect.top + Math.random() * rect.height,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 75,
          size: 3 + Math.random() * 6, color: colors[i % colors.length]
        });
      }
    }
    const labelX = rect.width < 140 ? rect.left + rect.width / 2 : px;
    hits.push({ x: Math.max(24, Math.min(width - 24, labelX)), y: py, age: 0, pixels });
    return true;
  }

  function updateShots(dt) {
    // Sample along the path, even when a frame spans a whole line of text.
    const distance = 940 * dt;
    const steps = Math.max(1, Math.ceil(distance / 8));
    ctx.lineCap = 'round';
    for (let i = shots.length - 1; i >= 0; i--) {
      const bolt = shots[i];
      let spent = false;
      for (let j = 0; j < steps; j++) {
        bolt.x += bolt.dx * distance / steps;
        bolt.y += bolt.dy * distance / steps;
        if (bolt.x < 0 || bolt.y < 0 || bolt.x >= width || bolt.y >= height) {
          if (bolt.wrapped) { spent = true; break; }
          bolt.wrapped = true;
          bolt.x = (bolt.x + width) % width;
          bolt.y = (bolt.y + height) % height;
        }
        if (hit(bolt.x, bolt.y)) { spent = true; break; }
      }
      if (spent) { shots.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.moveTo(bolt.x - bolt.dx * 22, bolt.y - bolt.dy * 22);
      ctx.lineTo(bolt.x, bolt.y);
      ctx.lineWidth = 10; ctx.strokeStyle = '#42deff47'; ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = '#47eaff'; ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
  }

  function drawHits(dt) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const burst = hits[i];
      burst.age += dt;
      const t = burst.age;
      if (t >= .6) { hits.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - t / .6;
      for (const p of burst.pixels) {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x + p.vx * t, p.y + p.vy * t + 280 * t * t, p.size, p.size);
      }
      ctx.globalAlpha = Math.min(1, (.6 - t) * 4);
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      const rise = 14 + (reduced.matches ? 0 : 54 * t);
      const labelY = burst.y + (burst.y < 65 ? rise : -rise);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#251339';
      ctx.strokeText('+100', burst.x, labelY);
      ctx.fillStyle = '#fff2b3';
      ctx.fillText('+100', burst.x, labelY);
    }
  }

  function exhaust(dt, speed) {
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
    // Settle at the finger without overshooting and aiming backwards.
    const response = 1 - Math.exp(-(drag ? 60 : 8) * dt);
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
    const firing = spaceHeld || firePointer !== null;
    if (firing) shoot(now);
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = 1;
      updateShots(dt);
      drawHits(dt);
      exhaust(dt, speed);
    }
    const active = drag || keys.size || speed > .5 || sparks.length || firing || shots.length || hits.length;
    frame = active ? requestAnimationFrame(fly) : 0;
  }
})();
