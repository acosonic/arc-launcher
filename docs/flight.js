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
  const bombButton = document.getElementById('bomb');
  const effects = document.getElementById('effects');
  const retry = document.getElementById('retry');
  const hearts = document.getElementById('lives');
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
  const rocks = [];
  const rockArt = new Image();
  const rechargeTime = 5;
  let sounds, lives, shield, spawnIn, bomb, recharge;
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

  function enableSounds() {
    if (effects.getAttribute('aria-pressed') !== 'true') return;
    try {
      sounds ??= window.createFlightSounds();
      sounds?.resume();
    } catch {
      // Audio is optional when the browser cannot start a context.
      effects.disabled = true;
    }
  }
  function stopSounds() {
    sounds?.close();
    sounds = null;
  }
  effects.addEventListener('click', () => {
    const on = effects.getAttribute('aria-pressed') !== 'true';
    effects.setAttribute('aria-pressed', String(on));
    effects.title = on ? 'Mute sound effects' : 'Enable sound effects';
    if (on) { enableSounds(); sounds?.play('hit'); }
    else stopSounds();
  });
  flight.addEventListener('pointerdown', () => sounds?.resume());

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
    } else if (!lives) {
      if (key === 'r' && !e.repeat) restart();
    } else if (key === 'b') {
      if (!e.repeat) dropBomb();
    } else if (key === ' ' && !e.target.closest?.('button:not(#fire), [role="button"]')) {
      e.preventDefault();
      if (!e.repeat) {
        spaceHeld = true;
        sounds?.resume();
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      releaseControls();
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!flight.hidden) wake();
  });

  ship.addEventListener('pointerdown', e => {
    if (!lives || drag || e.button !== 0) return;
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
    if (!lives || firePointer !== null || e.button !== 0) return;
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
  bombButton.addEventListener('pointerdown', e => { if (e.button === 0) dropBomb(); });
  bombButton.addEventListener('click', e => { if (e.detail === 0) dropBomb(); });
  retry.addEventListener('click', restart);
  land.addEventListener('click', dock);
  flight.addEventListener('click', e => {
    // Mouse clicks must not redirect the next Space press to the button.
    if (e.detail) e.target.closest('button')?.blur();
  });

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
    flight.classList.remove('lost');
    ship.append(rocket);
    if (!rockArt.src) rockArt.src = 'asteroid.svg';
    setLives(3);
    spawnIn = .85;
    shield = 0;
    enableSounds();
    sounds?.play('launch');
    resize();
    x = width / 2;
    y = start.top > 0 && start.bottom < height ? start.top + start.height / 2 : height / 2;
    vx = reduced.matches ? 0 : Math.min(960, width * 1.5);
    vy = reduced.matches ? 0 : -600;
    angle = 0;
    placeShip();
  }

  function setLives(count) {
    lives = count;
    hearts.textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives);
    hearts.setAttribute('aria-label', lives + (lives === 1 ? ' life' : ' lives'));
  }

  function restart() {
    dock();
    takeOff();
  }

  function clearHazards() {
    rocks.length = 0;
    shots.length = 0;
    bomb = null;
    recharge = 0;
    bombButton.disabled = false;
  }

  function dock() {
    cancelAnimationFrame(frame);
    frame = 0;
    releaseControls();
    stopSounds();
    clearHazards();
    document.querySelectorAll('.flight-hit').forEach(el => el.classList.remove('flight-hit'));
    hits.length = 0;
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
    if (!ctx || !lives || flight.hidden || now < nextShot) return;
    nextShot = now + 165;
    sounds?.play('shot');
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

  function hitPage(px, py, silent = false) {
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
    if (!silent) sounds?.play('hit');
    burst(px, py, 100, rect);
    return true;
  }

  function burst(px, py, value, rect) {
    if (value) {
      points += value;
      score.textContent = points + ' pts';
    }
    const pixels = [];
    if (!reduced.matches) {
      for (let i = 0; i < 32; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 220;
        pixels.push({
          x: !rect || i % 2 ? px : rect.left + Math.random() * rect.width,
          y: !rect || i % 2 ? py : rect.top + Math.random() * rect.height,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 75,
          size: 3 + Math.random() * 6, color: colors[i % colors.length]
        });
      }
    }
    const labelX = rect && rect.width < 140 ? rect.left + rect.width / 2 : px;
    hits.push({ x: Math.max(24, Math.min(width - 24, labelX)), y: py, age: 0, pixels, value });
  }

  function spawnRock() {
    // Start away from the pilot, including when the ship hugs a screen edge.
    const left = x > width * .7 || (x > width * .3 && Math.random() < .5);
    const radius = size * (.21 + Math.random() * .10);
    const speed = (width < 600 ? 66 : 98) + Math.random() * 30;
    rocks.push({
      x: left ? -radius : width + radius,
      y: (height - 76) * (.12 + Math.random() * .76),
      vx: left ? speed : -speed, vy: 0, speed, radius,
      angle: Math.random() * 6, spin: (left ? 1 : -1) * (.5 + Math.random())
    });
  }

  function shatter(index) {
    const [rock] = rocks.splice(index, 1);
    burst(rock.x, rock.y, 250);
  }

  function updateRocks(dt) {
    shield = Math.max(0, shield - dt);
    spawnIn -= dt;
    if (spawnIn <= 0 && rocks.length < (width < 600 ? 3 : 5)) {
      spawnRock();
      spawnIn = 2.4 + Math.random() * .9;
    }
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      const dx = x - r.x, dy = y - r.y;
      const distance = Math.hypot(dx, dy);
      if (distance < r.radius + size * .15) {
        if (bomb) { shatter(i); continue; }
        rocks.splice(i, 1);
        if (shield > 0) continue;
        setLives(lives - 1);
        burst(x, y, 0);
        sounds?.play(lives ? 'damage' : 'lost');
        if (!lives) {
          flight.classList.add('lost');
          releaseControls();
          clearHazards();
          return;
        }
        shield = 2.5;
        continue;
      }
      // Limited turning speed lets a sharp change of course shake a pursuer.
      const turn = 1 - Math.exp(-1.5 * dt);
      r.vx += (dx / distance * r.speed - r.vx) * turn;
      r.vy += (dy / distance * r.speed - r.vy) * turn;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (!reduced.matches) r.angle += r.spin * dt;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.angle);
      ctx.shadowColor = '#ff603a';
      ctx.shadowBlur = 12;
      if (rockArt.naturalWidth) {
        ctx.drawImage(rockArt, -r.radius, -r.radius, r.radius * 2, r.radius * 2);
      } else {
        ctx.fillStyle = '#ff9162';
        ctx.beginPath(); ctx.arc(0, 0, r.radius, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (shield > 0) {
      ctx.strokeStyle = '#80faff';
      ctx.lineWidth = 2;
      ctx.globalAlpha = Math.min(1, shield * 2);
      ctx.beginPath(); ctx.arc(x, y, size * .41, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function dropBomb() {
    if (flight.hidden || !lives || !ctx || recharge) return;
    sounds?.resume();
    sounds?.play('charge');
    recharge = rechargeTime;
    bombButton.disabled = true;
    bombButton.style.setProperty('--charge', '0');
    bomb = { x, y, dx: Math.sin(angle), dy: -Math.cos(angle), age: 0 };
  }

  function detonate() {
    sounds?.play('boom');
    while (rocks.length) shatter(rocks.length - 1);
    spawnIn = 2;
    // The shockwave clears the sky, but only nearby page content breaks.
    const radius = Math.min(240, width * .47);
    for (const target of document.querySelectorAll(targets)) {
      const rect = target.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
      if (Math.hypot(cx - bomb.x, cy - bomb.y) <= radius &&
          target.contains(document.elementFromPoint(cx, cy))) hitPage(cx, cy, true);
    }
  }

  function updateBomb(dt) {
    if (recharge) {
      recharge = Math.max(0, recharge - dt);
      bombButton.style.setProperty('--charge', 1 - recharge / rechargeTime);
      if (!recharge) bombButton.disabled = false;
    }
    if (!bomb) return;
    const fuse = .28;
    const charging = bomb.age < fuse;
    bomb.age += dt;
    if (charging) {
      bomb.x = Math.max(14, Math.min(width - 14, bomb.x + bomb.dx * dt * 320));
      bomb.y = Math.max(14, Math.min(height - 14, bomb.y + bomb.dy * dt * 320));
      if (bomb.age >= fuse) detonate();
    }
    const t = (bomb.age - fuse) / .55;
    if (t >= 1) { bomb = null; return; }
    ctx.save();
    ctx.translate(bomb.x, bomb.y);
    ctx.shadowColor = '#c467ff';
    ctx.shadowBlur = 18;
    if (t < 0) {
      ctx.fillStyle = '#f7c9ff';
      ctx.beginPath(); ctx.arc(0, 0, 10 + t * 8, 0, Math.PI * 2); ctx.fill();
    }
    const wave = reduced.matches ? 48 : (2 * t - t * t) * Math.hypot(width, height);
    ctx.globalAlpha = 1 - Math.max(0, t);
    ctx.strokeStyle = '#e6c9ff';
    ctx.lineWidth = t < 0 ? 2 : 7;
    ctx.beginPath(); ctx.arc(0, 0, t < 0 ? 15 : wave, 0, Math.PI * 2); ctx.stroke();
    if (t > 0 && !reduced.matches) {
      ctx.strokeStyle = '#71f7ff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, wave * .82, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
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
        const rock = rocks.findIndex(r => Math.hypot(bolt.x - r.x, bolt.y - r.y) <= r.radius + 3);
        if (rock !== -1) {
          shatter(rock);
          sounds?.play('rock');
          spent = true;
          break;
        }
        if (hitPage(bolt.x, bolt.y)) { spent = true; break; }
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
      const label = burst.value ? '+' + burst.value : '−1 ♥';
      const offset = burst.value ? 14 : size * .48;
      const rise = offset + (reduced.matches ? 0 : 54 * t);
      const labelY = burst.y + (burst.y < offset + 51 ? rise : -rise);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#251339';
      ctx.strokeText(label, burst.x, labelY);
      ctx.fillStyle = burst.value ? '#fff2b3' : '#ff7192';
      ctx.fillText(label, burst.x, labelY);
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
      if (lives) {
        updateBomb(dt);
        updateShots(dt);
        updateRocks(dt);
      }
      drawHits(dt);
      exhaust(dt, speed);
    }
    const active = (ctx && lives) || drag || keys.size || speed > .5 || sparks.length || hits.length;
    frame = active ? requestAnimationFrame(fly) : 0;
  }
})();
