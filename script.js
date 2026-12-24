/* =====================================================================
   FENCING REFLEX  (G0222)  -  HTML5 Canvas + Vanilla JavaScript
   Three playable levels: Beginner's Duel, Tactical Duel, Championship Duel
   ===================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------
     Constants
  --------------------------------------------------------------- */
  const TAU = Math.PI * 2;
  const W = 960, H = 540;
  const FLOOR_Y = 455;                    // y of the fencers' feet
  const PISTE_L = 90, PISTE_R = 870;      // piste end lines
  const MIN_GAP = 95;                     // closest the fencers may stand
  const DIRS = ['high', 'mid', 'low'];
  const DIR_COL = { high: '#4cc9ff', mid: '#ffd166', low: '#ff6b8b' };
  const DIR_ANG = { high: -0.55, mid: 0, low: 0.55 };
  const ZONE_Y = { high: FLOOR_Y - 175, mid: FLOOR_Y - 125, low: FLOOR_Y - 62 };
  const BLOCK_KEY = { high: 'A', mid: 'D', low: 'F' };
  const ATTACK_KEY = { high: 'J', mid: 'K', low: 'L' };
  const BODY_HW = 20, SHOULDER = 6, ARM_ATK = 55, BLADE = 95;
  const PAD_RADIUS = 48, SURGE_DUR = 5;
  const PLAYER_ACCENT = '#2fa8ff', OPP_ACCENT = '#ff5a6e';

  /* ---------------------------------------------------------------
     Level configuration  (each level changes AI, timing, arena, rules)
  --------------------------------------------------------------- */
  const LEVELS = [
    {
      id: 1, name: "Beginner's Duel", diff: 'Easy', arena: 'Training Hall',
      target: 60, time: 120,
      telegraph: 1.05, comboTele: 0.8, comboChance: 0, maxCombo: 1, feintChance: 0,
      idle: [1.5, 2.6], oppSpeed: 120, oppLunge: 42, playerLunge: 55,
      blockWindow: 0.55, perfectWindow: 0.25, stagger: 1.5,
      hitDamage: 14, hitPts: 10, glance: 5, blockPts: 3, perfectPts: 6,
      staminaMax: 100, regen: 35, atkCost: 5, blkCost: 0, spCost: 15, specials: 3, spDur: 1.0,
      switches: false, counterAI: false, strobe: false, hints: true, cue: true,
      brief: [
        'Move with <b>W / S</b> to find your distance.',
        'Watch the glowing ring: it shows the attack line. When it closes in, block with <b>A</b> (high), <b>D</b> (mid) or <b>F</b> (low).',
        'A blocked attack leaves the opponent <b>open</b>. Counter with <b>J / K / L</b> at the green marker.',
        'Step back out of reach and the lunge whiffs, which also opens the opponent.',
        'Reach 60 points before the clock runs out.'
      ]
    },
    {
      id: 2, name: 'Tactical Duel', diff: 'Medium', arena: 'Professional Arena',
      target: 80, time: 115,
      telegraph: 0.8, comboTele: 0.62, comboChance: 0.4, maxCombo: 2, feintChance: 0,
      idle: [0.9, 1.6], oppSpeed: 155, oppLunge: 50, playerLunge: 50,
      blockWindow: 0.42, perfectWindow: 0.18, stagger: 1.05,
      hitDamage: 18, hitPts: 10, glance: 3, blockPts: 4, perfectPts: 7,
      staminaMax: 90, regen: 14, atkCost: 14, blkCost: 6, spCost: 30, specials: 3, spDur: 0.9,
      switches: true, swCool: 12, slowDur: 6, counterAI: true, strobe: false, hints: true, cue: false,
      brief: [
        'Faster opponent with two-strike combinations.',
        'Stamina is capped: blocks and attacks drain it. Special guard (<b>Space</b>) is limited to 3 uses.',
        'Stand on a floor pad and press <b>E</b>. Pad <b>A</b> slows the opponent with dimmed lights, pad <b>B</b> is a power surge that refills stamina.',
        'Switches recharge slowly. Use them at the right moment.',
        'Reach 80 points before time runs out.'
      ]
    },
    {
      id: 3, name: 'Championship Duel', diff: 'Hard', arena: 'Championship Arena',
      target: 100, time: 110,
      telegraph: 0.62, comboTele: 0.5, comboChance: 0.6, maxCombo: 3, feintChance: 0.35,
      idle: [0.5, 1.0], oppSpeed: 190, oppLunge: 58, playerLunge: 48,
      blockWindow: 0.34, perfectWindow: 0.13, stagger: 0.7,
      hitDamage: 22, hitPts: 10, glance: 0, blockPts: 5, perfectPts: 9,
      staminaMax: 70, regen: 10, atkCost: 16, blkCost: 8, spCost: 40, specials: 2, spDur: 0.8,
      switches: true, swCool: 16, slowDur: 4, counterAI: true, strobe: true, hints: false, cue: false,
      brief: [
        'The champion is fast, reads your mistakes and punishes them instantly.',
        '<b>Feints:</b> the indicator can switch lines at the last moment. Do not commit too early.',
        'Three-strike combinations. Only the final block opens the champion up.',
        'Strict stamina (70), only 2 special guards, and the arena lights strobe.',
        'Wrong zone on an opening is simply deflected. Reach 100 points to be crowned.'
      ]
    }
  ];

  /* ---------------------------------------------------------------
     DOM helpers
  --------------------------------------------------------------- */
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');

  function setText(id, v) { const e = $(id); if (e) e.textContent = v; }
  function setW(id, pct) { const e = $(id); if (e) e.style.width = Math.max(0, Math.min(100, pct)) + '%'; }
  function on(id, fn) { const e = $(id); if (e) e.addEventListener('click', fn); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function fmtTime(t) {
    t = Math.max(0, Math.ceil(t));
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* ---------------------------------------------------------------
     Audio (tiny WebAudio synth, no assets)
  --------------------------------------------------------------- */
  let actx = null, muted = false, reducedFx = false;
  function ensureAudio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === 'suspended' && typeof actx.resume === 'function') {
      actx.resume().catch(() => {});
    }
    return actx;
  }
  function playTone(freq, dur, type, vol, slide, delay) {
    if (muted) return;
    try {
      const ac = ensureAudio();
      if (!ac) return;
      const t0 = ac.currentTime + (delay || 0);
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
      g.gain.setValueAtTime(vol || 0.05, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* audio unavailable */ }
  }
  function beep(freq, dur, type, vol, slide) {
    playTone(freq, dur, type, vol, slide, 0);
  }
  const sfx = {
    bell: () => {
      playTone(1046, 0.28, 'triangle', 0.07, -12, 0);
      playTone(1568, 0.2, 'sine', 0.04, -20, 0.01);
    },
    block: () => {
      playTone(860, 0.09, 'triangle', 0.06, -240, 0);
      playTone(1240, 0.05, 'sine', 0.03, -180, 0.01);
    },
    parry: () => {
      playTone(1280, 0.14, 'triangle', 0.07, -180, 0);
      playTone(1920, 0.12, 'sine', 0.05, -240, 0.03);
    },
    hit: () => {
      playTone(160, 0.24, 'sawtooth', 0.07, -75, 0);
      playTone(95, 0.16, 'triangle', 0.06, -35, 0.02);
    },
    feint: () => {
      playTone(300, 0.09, 'square', 0.035, 360, 0);
      playTone(540, 0.08, 'triangle', 0.03, -240, 0.06);
    },
    switchA: () => {
      playTone(520, 0.34, 'sine', 0.06, -260, 0);
      playTone(390, 0.28, 'triangle', 0.04, -180, 0.08);
    },
    switchB: () => {
      playTone(440, 0.14, 'triangle', 0.05, 110, 0);
      playTone(554, 0.16, 'triangle', 0.05, 120, 0.08);
      playTone(659, 0.22, 'triangle', 0.06, 220, 0.16);
    },
    tick: (urgent) => {
      playTone(urgent ? 980 : 720, 0.045, 'sine', urgent ? 0.045 : 0.03, 0, 0);
    },
    fanfare: () => {
      [523, 659, 784, 1047].forEach((f, i) => {
        playTone(f, i === 3 ? 0.42 : 0.16, 'triangle', 0.06, 0, i * 0.1);
      });
    }
  };

  /* ---------------------------------------------------------------
     Game state
  --------------------------------------------------------------- */
  const G = {
    state: 'menu', levelIdx: 0, clock: 0, shake: 0, hitstop: 0,
    unlocked: 1, best: 0, bank: [0, 0, 0], levelBest: [0, 0, 0],
    pending: null, strobe: 0, strobeCd: 8
  };
  let cfg = LEVELS[0];
  let L = null, player = null, opp = null;
  let switches = [], particles = [], floats = [], flashes = [], trails = [];
  let bg = null;
  const keys = new Set();

  function loadProgress() {
    try {
      G.unlocked = clamp(parseInt(localStorage.getItem('fr_unlocked') || '1', 10) || 1, 1, 3);
      G.best = parseInt(localStorage.getItem('fr_best') || '0', 10) || 0;
      const savedBest = JSON.parse(localStorage.getItem('fr_lvl_best') || '[0,0,0]');
      if (Array.isArray(savedBest) && savedBest.length === 3) {
        G.levelBest = savedBest.map((n) => Math.max(0, parseInt(n, 10) || 0));
      }
      muted = localStorage.getItem('fr_muted') === '1';
      const savedFx = localStorage.getItem('fr_reduced_fx');
      if (savedFx !== null) reducedFx = savedFx === '1';
      else if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) reducedFx = true;
    } catch (e) { /* storage blocked */ }
  }
  function saveProgress() {
    try {
      localStorage.setItem('fr_unlocked', String(G.unlocked));
      localStorage.setItem('fr_best', String(G.best));
      localStorage.setItem('fr_lvl_best', JSON.stringify(G.levelBest));
    } catch (e) { /* storage blocked */ }
  }
  function savePrefs() {
    try {
      localStorage.setItem('fr_muted', muted ? '1' : '0');
      localStorage.setItem('fr_reduced_fx', reducedFx ? '1' : '0');
    } catch (e) { /* storage blocked */ }
  }
  function addShake(amount) {
    G.shake = Math.max(G.shake, reducedFx ? amount * 0.25 : amount);
  }
  function syncTopBar() {
    const pBtn = $('pauseBtn');
    if (pBtn) {
      const canPause = G.state === 'playing' || G.state === 'paused';
      const isPaused = G.state === 'paused';
      pBtn.disabled = !canPause;
      pBtn.textContent = isPaused ? 'Resume (Esc)' : 'Pause (Esc)';
      pBtn.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
    }
    const rBtn = $('restartBtn');
    if (rBtn) {
      const canRestart = G.state === 'playing' || G.state === 'paused' || G.state === 'gameover';
      rBtn.disabled = !canRestart;
    }
    const mBtn = $('muteBtn');
    if (mBtn) {
      mBtn.textContent = 'Sound: ' + (muted ? 'Off' : 'On');
      mBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    }
    const fBtn = $('fxBtn');
    if (fBtn) {
      fBtn.textContent = 'Effects: ' + (reducedFx ? 'Reduced' : 'Full');
      fBtn.setAttribute('aria-pressed', reducedFx ? 'true' : 'false');
    }
  }
  function bankSum() { return G.bank[0] + G.bank[1] + G.bank[2]; }
  function totalNow() {
    let t = 0;
    for (let i = 0; i < 3; i++) if (i !== G.levelIdx) t += G.bank[i];
    return t + (L ? L.score : 0);
  }

  /* ---------------------------------------------------------------
     Level setup
  --------------------------------------------------------------- */
  function setupLevel(idx) {
    cfg = LEVELS[idx];
    G.levelIdx = idx;
    G.pending = null; G.shake = 0; G.hitstop = 0; G.strobe = 0;
    G.strobeCd = 6 + Math.random() * 5;
    L = {
      score: 0, opp: 0, time: cfg.time, blocks: 0, perfects: 0, hits: 0,
      attacks: 0, damageTaken: 0,
      slowT: 0, surgeT: 0, bonusSpecial: false, msgCd: 0,
      pHpTrail: 100, oHpTrail: 100, streak: 0, bestStreak: 0,
      startBanner: 1.4, lastTickSec: 11
    };
    player = {
      x: 330, face: 1, state: 'idle', t: 0, dir: 'mid', atkT: 0, resolved: false,
      blockT: 0, lungeVis: 0, hp: 100, stamina: cfg.staminaMax, specials: cfg.specials,
      flash: 0, invuln: 0, buf: null, walk: 0
    };
    opp = {
      x: 630, face: -1, state: 'idle', t: 1.2, dir: 'mid', shown: 'mid', fake: null,
      plan: [], si: 0, teleT: 0, teleDur: 1, switchAt: -1, open: 'mid', openDur: 1,
      lungeVis: 0, flash: 0, feintFlash: 0, guardT: 0, guardDir: 'mid', outcome: null,
      perfect: false, walk: 0
    };
    switches = cfg.switches ? [
      { id: 'A', x: 175, cool: 0, name: 'SLOW LIGHTS', col: '#7cf4ff' },
      { id: 'B', x: 345, cool: 0, name: 'POWER SURGE', col: '#ffe27a' }
    ] : [];
    particles = []; floats = []; flashes = []; trails = [];
    bg = makeBackground(idx);
    updateLevelHUD();
  }

  function updateLevelHUD() {
    setText('levelLabel', 'LEVEL ' + cfg.id);
    setText('levelName', cfg.name);
    const d = $('levelDiff');
    if (d) { d.textContent = cfg.diff; d.className = 'diff ' + cfg.diff.toLowerCase(); }
    setText('target', cfg.target);
  }

  /* ---------------------------------------------------------------
     Arena backgrounds (pre-rendered per level)
  --------------------------------------------------------------- */
  function makeBackground(idx) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const r = mulberry32(idx * 977 + 13);
    if (idx === 0) bgTraining(g, r);
    else if (idx === 1) bgPro(g, r);
    else bgChamp(g, r);
    drawPiste(g, idx);
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.98);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, idx === 2 ? 'rgba(0,0,8,0.7)' : 'rgba(0,0,10,0.45)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    return c;
  }

  function bgTraining(g, r) {
    let gr = g.createLinearGradient(0, 0, 0, 385);
    gr.addColorStop(0, '#24365a'); gr.addColorStop(1, '#344f7e');
    g.fillStyle = gr; g.fillRect(0, 0, W, 390);
    // padded wall mats
    for (let x = 18; x < W; x += 150) {
      rr(g, x, 150, 132, 205, 8);
      g.fillStyle = '#2b62b8'; g.fill();
      g.strokeStyle = '#7fb2ff'; g.lineWidth = 2; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1;
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x, 150 + i * 51); g.lineTo(x + 132, 150 + i * 51); g.stroke(); }
    }
    // windows with light beams
    for (let x = 70; x < W; x += 250) {
      g.fillStyle = 'rgba(207,230,255,0.07)';
      g.beginPath(); g.moveTo(x, 100); g.lineTo(x + 120, 100); g.lineTo(x + 230, 390); g.lineTo(x + 60, 390); g.closePath(); g.fill();
      rr(g, x, 28, 120, 72, 6);
      g.fillStyle = 'rgba(207,230,255,0.9)'; g.fill();
      g.strokeStyle = '#e8f1ff'; g.lineWidth = 4; g.stroke();
      g.lineWidth = 2; g.beginPath(); g.moveTo(x + 60, 28); g.lineTo(x + 60, 100); g.moveTo(x, 64); g.lineTo(x + 120, 64); g.stroke();
    }
    // wall text + clock face (hands rendered live per frame)
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.font = 'bold 22px Arial'; g.textAlign = 'center';
    g.fillText('TRAINING HALL', W / 2, 128);
    g.beginPath(); g.arc(W / 2 + 200, 80, 26, 0, TAU); g.fillStyle = '#e8f1ff'; g.fill();
    g.strokeStyle = '#9fb0cc'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#1b2742'; g.beginPath(); g.arc(W / 2 + 200, 80, 2.5, 0, TAU); g.fill();
    // sword rack (left) and practice dummy (right)
    g.fillStyle = '#4a3a2c'; g.fillRect(30, 300, 90, 8); g.fillRect(36, 300, 6, 86); g.fillRect(108, 300, 6, 86);
    g.strokeStyle = '#d7e0ef'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(48 + i * 14, 300); g.lineTo(54 + i * 14, 236); g.stroke(); }
    g.fillStyle = '#6c7b97'; g.fillRect(902, 270, 8, 118);
    g.fillStyle = '#c9a36a'; g.beginPath(); g.arc(906, 300, 22, 0, TAU); g.fill();
    g.fillStyle = '#b08a54'; g.fillRect(888, 318, 36, 46);
    // floor
    gr = g.createLinearGradient(0, 388, 0, H);
    gr.addColorStop(0, '#3c4f74'); gr.addColorStop(1, '#1b2640');
    g.fillStyle = gr; g.fillRect(0, 388, W, H - 388);
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 80) { g.beginPath(); g.moveTo(x, 388); g.lineTo(x - (x - W / 2) * 0.2, H); g.stroke(); }
    for (let y = 410; y < H; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = '#e8f1ff'; g.fillRect(0, 384, W, 5);
  }

  function crowdRows(g, r, rows, y0, step, palette, rim) {
    for (let row = 0; row < rows; row++) {
      const y = y0 + row * 40;
      for (let x = -10 + (row % 2) * 14; x < W + 20; x += step) {
        if (r() < 0.08) continue;
        const col = pick2(r, palette);
        g.fillStyle = col;
        g.beginPath(); g.ellipse(x, y + 22, 15, 20, 0, Math.PI, TAU); g.fill();
        g.beginPath(); g.arc(x, y + 2, 9, 0, TAU); g.fill();
        if (rim) { g.strokeStyle = rim; g.lineWidth = 1; g.beginPath(); g.arc(x, y + 2, 9, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      }
    }
  }
  function pick2(r, arr) { return arr[Math.floor(r() * arr.length)]; }

  function bgPro(g, r) {
    let gr = g.createLinearGradient(0, 0, 0, 390);
    gr.addColorStop(0, '#08102a'); gr.addColorStop(1, '#17294f');
    g.fillStyle = gr; g.fillRect(0, 0, W, 392);
    crowdRows(g, r, 4, 105, 28, ['#0d1a3a', '#10224a', '#16305f', '#1d3a70', '#2b4f8c', '#0b1430'], null);
    // truss + lamps
    g.fillStyle = '#0c1330'; g.fillRect(0, 0, W, 30);
    for (let x = 30; x < W; x += 80) {
      const lg = g.createRadialGradient(x, 30, 2, x, 30, 60);
      lg.addColorStop(0, 'rgba(210,235,255,0.85)'); lg.addColorStop(1, 'rgba(210,235,255,0)');
      g.fillStyle = lg; g.fillRect(x - 60, 0, 120, 100);
      g.fillStyle = '#eaf4ff'; g.beginPath(); g.arc(x, 26, 6, 0, TAU); g.fill();
    }
    // LED advertising board
    rr(g, 40, 318, W - 80, 40, 6);
    g.fillStyle = '#02050f'; g.fill();
    g.strokeStyle = '#2fa8ff'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#5cc6ff'; g.font = 'bold 17px Arial'; g.textAlign = 'center';
    g.fillText('FENCING FEDERATION CUP  \u2022  TACTICAL DUEL  \u2022  PRO SERIES', W / 2, 344);
    // light towers
    [40, 920].forEach((x) => {
      g.fillStyle = '#1a2547'; g.fillRect(x - 6, 40, 12, 280);
      for (let i = 0; i < 4; i++) {
        const lg = g.createRadialGradient(x, 70 + i * 40, 2, x, 70 + i * 40, 34);
        lg.addColorStop(0, 'rgba(220,240,255,0.95)'); lg.addColorStop(1, 'rgba(220,240,255,0)');
        g.fillStyle = lg; g.fillRect(x - 34, 36 + i * 40, 68, 68);
      }
    });
    // glossy floor
    gr = g.createLinearGradient(0, 360, 0, H);
    gr.addColorStop(0, '#12214a'); gr.addColorStop(1, '#070d20');
    g.fillStyle = gr; g.fillRect(0, 360, W, H - 360);
    g.fillStyle = 'rgba(92,198,255,0.07)';
    for (let x = 60; x < W; x += 160) g.fillRect(x, 362, 3, H - 362);
  }

  function bgChamp(g, r) {
    let gr = g.createLinearGradient(0, 0, 0, 390);
    gr.addColorStop(0, '#02040c'); gr.addColorStop(1, '#0c1433');
    g.fillStyle = gr; g.fillRect(0, 0, W, 392);
    crowdRows(g, r, 5, 80, 24, ['#050914', '#070c1c', '#0a1126', '#0d152e', '#101a3a'], 'rgba(120,190,255,0.35)');
    // truss
    g.fillStyle = '#080d20'; g.fillRect(0, 0, W, 36);
    for (let x = 20; x < W; x += 46) {
      g.fillStyle = '#0e1630'; g.fillRect(x, 0, 3, 36);
      g.fillStyle = '#bfe6ff'; g.beginPath(); g.arc(x + 20, 30, 4, 0, TAU); g.fill();
    }
    // championship banner
    rr(g, 280, 48, 400, 62, 10);
    const bgrad = g.createLinearGradient(280, 48, 680, 110);
    bgrad.addColorStop(0, '#dfe8f7'); bgrad.addColorStop(0.5, '#ffffff'); bgrad.addColorStop(1, '#aebbd2');
    g.fillStyle = bgrad; g.fill();
    g.strokeStyle = '#2fa8ff'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#0a1330'; g.font = 'bold 30px Arial'; g.textAlign = 'center';
    g.fillText('CHAMPIONSHIP FINAL', W / 2, 90);
    // side banners
    [90, 870].forEach((x) => {
      const sg = g.createLinearGradient(0, 40, 0, 300);
      sg.addColorStop(0, '#2fa8ff'); sg.addColorStop(1, '#0b2a5c');
      g.fillStyle = sg; g.fillRect(x - 28, 40, 56, 230);
      g.beginPath(); g.moveTo(x - 28, 270); g.lineTo(x, 295); g.lineTo(x + 28, 270); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = 'bold 26px Arial'; g.fillText('\u2694', x, 160);
    });
    // LED board
    rr(g, 120, 318, W - 240, 36, 6);
    g.fillStyle = '#01030a'; g.fill();
    g.strokeStyle = '#8fd4ff'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#bfe6ff'; g.font = 'bold 16px Arial';
    g.fillText('WORLD CHAMPIONSHIP  \u2022  FINAL BOUT  \u2022  FENCING REFLEX', W / 2, 342);
    // black glossy floor
    gr = g.createLinearGradient(0, 358, 0, H);
    gr.addColorStop(0, '#0a1230'); gr.addColorStop(1, '#02040c');
    g.fillStyle = gr; g.fillRect(0, 358, W, H - 358);
  }

  function drawPiste(g, idx) {
    const y0 = FLOOR_Y - 16, h = 52;
    // reflection / glow under piste
    if (idx >= 1) {
      const rg = g.createLinearGradient(0, y0 + h, 0, y0 + h + 40);
      rg.addColorStop(0, idx === 2 ? 'rgba(47,168,255,0.35)' : 'rgba(150,200,255,0.2)');
      rg.addColorStop(1, 'rgba(47,168,255,0)');
      g.fillStyle = rg; g.fillRect(PISTE_L, y0 + h, PISTE_R - PISTE_L, 40);
    }
    g.save();
    if (idx === 2) { g.shadowColor = '#2fa8ff'; g.shadowBlur = 26; }
    const pg = g.createLinearGradient(0, y0, 0, y0 + h);
    const base = idx === 0 ? ['#c4cddd', '#98a5bb'] : idx === 1 ? ['#d4dceb', '#a7b4ca'] : ['#e6edf8', '#b3c1d9'];
    pg.addColorStop(0, base[0]); pg.addColorStop(1, base[1]);
    g.fillStyle = pg;
    g.fillRect(PISTE_L, y0, PISTE_R - PISTE_L, h);
    g.restore();
    g.strokeStyle = 'rgba(30,45,80,0.18)'; g.lineWidth = 1;
    for (let x = PISTE_L + 20; x < PISTE_R; x += 20) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + h); g.stroke(); }
    // boundary lines
    g.lineWidth = 4; g.strokeStyle = idx === 2 ? '#2fa8ff' : '#f4f7fc';
    g.beginPath(); g.moveTo(PISTE_L, y0); g.lineTo(PISTE_L, y0 + h); g.moveTo(PISTE_R, y0); g.lineTo(PISTE_R, y0 + h); g.stroke();
    g.lineWidth = 3; g.strokeStyle = '#f4f7fc';
    g.beginPath(); g.moveTo(PISTE_L + 100, y0); g.lineTo(PISTE_L + 100, y0 + h); g.moveTo(PISTE_R - 100, y0); g.lineTo(PISTE_R - 100, y0 + h); g.stroke();
    g.strokeStyle = '#13213f'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(380, y0); g.lineTo(380, y0 + h); g.moveTo(580, y0); g.lineTo(580, y0 + h); g.moveTo(480, y0); g.lineTo(480, y0 + h); g.stroke();
    g.strokeStyle = 'rgba(19,33,63,0.6)'; g.lineWidth = 2;
    g.strokeRect(PISTE_L, y0, PISTE_R - PISTE_L, h);
  }

  /* ---------------------------------------------------------------
     Collision / reach
  --------------------------------------------------------------- */
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  // Blade-tip hitbox vs defender body hitbox
  function strikeConnects(att, def, dir, inflate) {
    const s = att.face;
    const lunge = att === player ? cfg.playerLunge : cfg.oppLunge;
    const a = DIR_ANG[dir] * 0.9;
    const tipX = att.x + s * (SHOULDER + ARM_ATK + BLADE * Math.cos(a) + lunge);
    const tipY = FLOOR_Y - 154 + DIR_ANG[dir] * 30 + Math.sin(a) * BLADE;
    const tip = { x: tipX - 6, y: tipY - 6, w: 12, h: 12 };
    const inf = inflate || 0;
    const body = { x: def.x - BODY_HW - inf, y: FLOOR_Y - 222, w: (BODY_HW + inf) * 2, h: 222 };
    return rectsOverlap(tip, body);
  }

  /* ---------------------------------------------------------------
     Effects
  --------------------------------------------------------------- */
  function sparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = rnd(80, 320);
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: rnd(0.25, 0.55), max: 0.55, col: color, size: rnd(1.5, 3.5) });
    }
  }
  function flt(text, x, y, color, size) {
    floats.push({ text, x, y, life: 1.1, max: 1.1, col: color || '#fff', size: size || 22 });
  }
  function fltPlayer(text, color) { flt(text, player.x, FLOOR_Y - 245, color); }
  function fltOpp(text, color) { flt(text, opp.x, FLOOR_Y - 245, color); }
  function fltCenter(text, color) { flt(text, W / 2, 190, color, 26); }
  function deny(reason) {
    if (L.msgCd > 0) return;
    L.msgCd = 0.4;
    fltPlayer(reason || 'NO STAMINA', '#ff9aa8');
    beep(140, 0.12, 'sawtooth', 0.04);
  }

  /* ---------------------------------------------------------------
     Scoring and end-of-level triggers
  --------------------------------------------------------------- */
  function burstCrowdFlashes(n) {
    if (G.levelIdx < 1 || reducedFx) return;
    for (let i = 0; i < n; i++) {
      flashes.push({ x: rnd(50, W - 50), y: rnd(95, 290), life: rnd(0.14, 0.24) });
    }
  }
  function addScore(n) {
    L.score += n;
    if (L.score >= cfg.target && !G.pending) {
      G.pending = { type: 'win', t: 1.1 };
      burstCrowdFlashes(10);
      fltCenter('MATCH POINT!', '#9be3ff');
      beep(880, 0.3, 'triangle', 0.06, 400);
    }
  }
  function loseLevel(reason) {
    if (G.pending) return;
    G.pending = { type: 'lose', t: 0.9, reason: reason };
    beep(180, 0.5, 'sawtooth', 0.06, -90);
  }

  /* ---------------------------------------------------------------
     Player actions
  --------------------------------------------------------------- */
  function canAct() { return player.state === 'idle' && !G.pending; }

  function doAction(a) {
    const p = player;
    if (a.indexOf('block-') === 0) {
      const d = a.slice(6);
      if (p.stamina < cfg.blkCost) { deny(); return; }
      p.stamina -= cfg.blkCost;
      p.state = 'block'; p.dir = d; p.t = cfg.blockWindow; p.blockT = 0;
      beep(300, 0.05, 'triangle', 0.04);
    } else if (a.indexOf('atk-') === 0) {
      const d = a.slice(4);
      if (p.stamina < cfg.atkCost) { deny(); return; }
      p.stamina -= cfg.atkCost;
      L.attacks++;
      p.state = 'attack'; p.dir = d; p.atkT = 0; p.resolved = false; p.t = 0.42;
      beep(660, 0.07, 'square', 0.03, -200);
    } else if (a === 'special') {
      if (p.specials <= 0) { deny('NO SPECIALS LEFT'); return; }
      if (p.stamina < cfg.spCost) { deny(); return; }
      p.specials--; p.stamina -= cfg.spCost;
      p.state = 'special'; p.t = cfg.spDur;
      fltPlayer('SPECIAL GUARD', '#ffffff');
      beep(420, 0.25, 'triangle', 0.05, 300);
    }
  }
  function tryAction(a) {
    if (G.pending) return;
    if (canAct()) doAction(a);
    else if (player.state !== 'stunned') player.buf = { act: a, t: 0.15 };
  }

  function activateSwitch() {
    if (G.pending) return;
    if (!cfg.switches) { fltPlayer('NO SWITCHES HERE', '#c9d3e3'); return; }
    if (!canAct()) return;
    const sw = switches.find((s) => Math.abs(player.x - s.x) < PAD_RADIUS);
    if (!sw) { fltPlayer('STAND ON A PAD, PRESS E', '#c9d3e3'); return; }
    if (sw.cool > 0) { fltPlayer('SWITCH RECHARGING', '#ff9aa8'); beep(140, 0.1, 'sawtooth', 0.03); return; }
    sw.cool = cfg.swCool;
    if (sw.id === 'A') {
      L.slowT = cfg.slowDur;
      fltCenter('LIGHTS DIMMED: OPPONENT SLOWED', '#7cf4ff');
      sfx.switchA();
    } else {
      player.stamina = cfg.staminaMax;
      L.surgeT = SURGE_DUR;
      if (!L.bonusSpecial) { player.specials++; L.bonusSpecial = true; }
      fltCenter('POWER SURGE!', '#ffe27a');
      sfx.switchB();
    }
    sparks(sw.x, FLOOR_Y + 10, sw.col, 26);
  }

  function resolvePlayerAttack() {
    const p = player, o = opp, dir = p.dir;
    if (!strikeConnects(p, o, dir, 0)) { fltPlayer('TOO FAR', '#c9d3e3'); return; }
    if (o.state === 'stagger') {
      const matched = dir === o.open;
      let pts = 0, label = '';
      if (matched) { pts = cfg.hitPts; label = 'TOUCH! +' + pts; }
      else if (cfg.glance > 0) { pts = cfg.glance; label = 'GLANCING +' + pts; }
      else {
        sparks((p.x + o.x) / 2, ZONE_Y[dir], '#c9d3e3', 14);
        fltPlayer('WRONG ZONE', '#ff9aa8');
        L.streak = 0;
        p.state = 'stunned'; p.t = 0.4; beep(200, 0.15, 'square', 0.04);
        return;
      }
      sparks(o.x - 30, ZONE_Y[dir], DIR_COL[dir], 30);
      fltOpp(label, '#9be3ff');
      o.state = 'hitstun'; o.t = 0.55; o.flash = 0.35; addShake(8);
      if (!reducedFx) G.hitstop = 0.055;
      L.hits++;
      L.streak++;
      if (L.streak > L.bestStreak) L.bestStreak = L.streak;
      beep(780, 0.14, 'sawtooth', 0.06, -300);
      addScore(pts);
    } else {
      // opponent guards: deflected, player is left open
      sparks((p.x + o.x) / 2, ZONE_Y[dir], '#e8f1ff', 18);
      fltPlayer('GUARDED - NOT OPEN', '#ffb3bd');
      o.guardT = 0.3; o.guardDir = dir;
      p.state = 'stunned'; p.t = 0.5;
      if (cfg.counterAI && o.state === 'idle') o.t = Math.min(o.t, 0.15);
      beep(240, 0.12, 'square', 0.04);
    }
  }

  /* ---------------------------------------------------------------
     Player update
  --------------------------------------------------------------- */
  function updatePlayer(dt) {
    const p = player;
    p.invuln = Math.max(0, p.invuln - dt);
    p.flash = Math.max(0, p.flash - dt);
    L.msgCd = Math.max(0, L.msgCd - dt);
    p.stamina = Math.min(cfg.staminaMax, p.stamina + cfg.regen * (L.surgeT > 0 ? 2 : 1) * dt);

    const lungeTarget = (p.state === 'attack' && p.atkT >= 0.1 && p.atkT < 0.32) ? cfg.playerLunge : 0;
    p.lungeVis += (lungeTarget - p.lungeVis) * Math.min(1, dt * 20);

    if (p.buf) {
      p.buf.t -= dt;
      if (p.buf.t <= 0) p.buf = null;
      else if (canAct()) { const a = p.buf.act; p.buf = null; doAction(a); }
    }

    switch (p.state) {
      case 'idle': {
        const f = keys.has('KeyW') || keys.has('ArrowUp');
        const b = keys.has('KeyS') || keys.has('ArrowDown');
        let v = 0;
        if (f && !b) v = 250; else if (b && !f) v = -230;
        p.x += v * dt;
        p.walk += Math.abs(v) * dt * 0.06;
        break;
      }
      case 'block':
        p.blockT += dt; p.t -= dt;
        if (p.t <= 0) { p.state = 'blockRecover'; p.t = 0.18; }
        break;
      case 'blockRecover':
      case 'specialRecover':
      case 'stunned':
        p.t -= dt;
        if (p.t <= 0) p.state = 'idle';
        break;
      case 'attack':
        p.atkT += dt; p.t -= dt;
        if (!p.resolved && p.atkT >= 0.1) { p.resolved = true; resolvePlayerAttack(); }
        if (p.state === 'attack' && p.t <= 0) p.state = 'idle';
        break;
      case 'special':
        p.t -= dt;
        if (p.t <= 0) { p.state = 'specialRecover'; p.t = 0.3; }
        break;
    }
  }

  /* ---------------------------------------------------------------
     Opponent AI
  --------------------------------------------------------------- */
  function beginAttack() {
    const o = opp;
    let n = 1;
    if (Math.random() < cfg.comboChance) n = 2 + Math.floor(Math.random() * (cfg.maxCombo - 1));
    const steps = [];
    let prev = null;
    for (let i = 0; i < n; i++) {
      let d = pick(DIRS);
      if (d === prev && Math.random() < 0.7) d = pick(DIRS.filter((x) => x !== prev));
      let fake = null;
      if (cfg.feintChance > 0 && Math.random() < cfg.feintChance) fake = pick(DIRS.filter((x) => x !== d));
      steps.push({ dir: d, fake: fake });
      prev = d;
    }
    o.plan = steps; o.si = 0;
    startTelegraph();
  }

  function startTelegraph() {
    const o = opp;
    const st = o.plan[o.si];
    o.dir = st.dir; o.fake = st.fake;
    const base = o.si === 0 ? cfg.telegraph : cfg.comboTele;
    const slow = L.slowT > 0 ? 1.45 : 1;
    o.teleDur = base * slow * (0.92 + Math.random() * 0.16);
    o.teleT = 0;
    o.state = 'telegraph';
    o.shown = st.fake ? st.fake : st.dir;
    o.switchAt = st.fake ? o.teleDur * 0.3 : -1;
    beep(900, 0.06, 'sine', 0.03);
  }

  function onBlock(perfect) {
    const o = opp;
    L.blocks++;
    if (perfect) L.perfects++;
    L.streak++;
    if (L.streak > L.bestStreak) L.bestStreak = L.streak;
    const pts = perfect ? cfg.perfectPts : cfg.blockPts;
    addScore(pts);
    const sx = (player.x + o.x) / 2;
    sparks(sx, ZONE_Y[o.dir], perfect ? '#ffffff' : DIR_COL[o.dir], perfect ? 40 : 22);
    fltPlayer(perfect ? 'PERFECT PARRY +' + pts : 'BLOCK +' + pts, perfect ? '#ffffff' : DIR_COL[o.dir]);
    addShake(perfect ? 6 : 3);
    if (perfect) {
      if (!reducedFx) G.hitstop = 0.045;
      burstCrowdFlashes(5);
      sfx.parry();
    } else {
      sfx.block();
    }
  }

  function onPlayerHit(wasBlocking) {
    const p = player;
    p.hp -= cfg.hitDamage;
    L.damageTaken += cfg.hitDamage;
    L.opp += cfg.hitPts;
    L.streak = 0;
    p.state = 'stunned'; p.t = 0.5; p.invuln = 0.7; p.flash = 0.4; p.buf = null;
    addShake(10);
    sparks(p.x + 20, ZONE_Y[opp.dir], '#ff5a6e', 30);
    fltPlayer(wasBlocking ? 'WRONG BLOCK!' : 'HIT!', '#ff5a6e');
    sfx.hit();
    if (p.hp <= 0) { p.hp = 0; loseLevel('You were knocked out of the match.'); }
  }

  function doStrike() {
    const o = opp;
    o.state = 'strike'; o.t = 0.22; o.outcome = null; o.perfect = false;
    beep(520, 0.09, 'sawtooth', 0.04, -200);
    if (G.pending || !strikeConnects(o, player, o.dir, 0)) {
      o.outcome = 'whiff';
      fltOpp('MISSED!', '#c9d3e3');
      return;
    }
    if (player.state === 'special') { o.outcome = 'blocked'; o.perfect = true; onBlock(true); return; }
    if (player.state === 'block' && player.dir === o.dir) {
      const perfect = player.blockT <= cfg.perfectWindow;
      o.outcome = 'blocked'; o.perfect = perfect; onBlock(perfect); return;
    }
    if (player.invuln > 0) { o.outcome = 'whiff'; return; }
    o.outcome = 'hit';
    onPlayerHit(player.state === 'block');
  }

  function enterStagger(dur, dir) {
    const o = opp;
    o.state = 'stagger'; o.t = dur; o.openDur = Math.max(0.1, dur);
    o.open = dir === 'high' ? 'low' : dir === 'low' ? 'high' : 'mid';
    fltOpp('OPENING!', '#6dffb0');
  }

  function endStrike() {
    const o = opp;
    const last = o.si >= o.plan.length - 1;
    if (o.outcome === 'blocked') {
      if (!last && !G.pending) { o.si++; startTelegraph(); return; }
      enterStagger(cfg.stagger + (o.perfect ? 0.3 : 0), o.dir);
    } else if (o.outcome === 'whiff') {
      enterStagger(cfg.stagger, o.dir);
    } else {
      o.state = 'recover'; o.t = 0.55;
    }
  }

  function updateOpp(dt) {
    const o = opp;
    const spd = cfg.oppSpeed * (L.slowT > 0 ? 0.65 : 1);
    o.flash = Math.max(0, o.flash - dt);
    o.feintFlash = Math.max(0, o.feintFlash - dt);
    o.guardT = Math.max(0, o.guardT - dt);
    const lt = o.state === 'strike' ? cfg.oppLunge : 0;
    o.lungeVis += (lt - o.lungeVis) * Math.min(1, dt * 20);

    switch (o.state) {
      case 'idle': {
        const inRange = strikeConnects(o, player, 'high', 14);
        o.walk += dt * 3;
        if (!inRange) o.x -= spd * dt;
        else if (o.x - player.x < 140) o.x += spd * 0.5 * dt;
        if (inRange && !G.pending) {
          o.t -= dt;
          if (o.t <= 0) beginAttack();
        }
        break;
      }
      case 'telegraph':
        o.teleT += dt;
        if (o.switchAt > 0 && o.teleT >= o.switchAt && o.shown !== o.dir) {
          o.shown = o.dir;
          o.feintFlash = 0.35;
          fltOpp('FEINT!', '#ffd166');
          sfx.feint();
        }
        if (!strikeConnects(o, player, o.dir, 0)) o.x -= spd * 0.55 * dt;
        if (o.teleT >= o.teleDur) doStrike();
        break;
      case 'strike':
        o.t -= dt;
        if (o.t <= 0) endStrike();
        break;
      case 'recover':
      case 'hitstun':
      case 'stagger':
        o.t -= dt;
        if (o.t <= 0) {
          o.state = 'idle';
          o.t = rnd(cfg.idle[0], cfg.idle[1]) * (cfg.counterAI ? 0.6 : 0.85);
        }
        break;
    }
  }

  function clampPositions() {
    player.x = clamp(player.x, PISTE_L + 30, Math.min(opp.x - MIN_GAP, PISTE_R - 40 - MIN_GAP));
    opp.x = clamp(opp.x, player.x + MIN_GAP, PISTE_R - 40);
  }

  /* ---------------------------------------------------------------
     Main update
  --------------------------------------------------------------- */
  function updateFX(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.life -= dt; f.y -= 34 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }
    for (let i = trails.length - 1; i >= 0; i--) {
      trails[i].life -= dt;
      if (trails[i].life <= 0) trails.splice(i, 1);
    }
    G.shake = Math.max(0, G.shake - dt * 40);
  }

  function update(dt) {
    G.clock += dt;
    updateFX(dt);
    if (G.hitstop > 0) {
      G.hitstop = Math.max(0, G.hitstop - dt);
      return;
    }
    if (G.levelIdx === 2 && !reducedFx && Math.random() < dt * 5) {
      flashes.push({ x: rnd(40, W - 40), y: rnd(110, 300), life: 0.14 });
    }

    if (G.pending) {
      G.pending.t -= dt;
      const slowDt = dt * 0.28;
      player.flash = Math.max(0, player.flash - slowDt);
      opp.flash = Math.max(0, opp.flash - slowDt);
      const pTarget = (player.state === 'attack' && player.atkT >= 0.1 && player.atkT < 0.32) ? cfg.playerLunge : 0;
      player.lungeVis += (pTarget - player.lungeVis) * Math.min(1, slowDt * 12);
      const oTarget = opp.state === 'strike' ? cfg.oppLunge : 0;
      opp.lungeVis += (oTarget - opp.lungeVis) * Math.min(1, slowDt * 12);
      if (G.pending.t <= 0) {
        const pe = G.pending; G.pending = null;
        if (pe.type === 'win') finishWin(); else finishLose(pe.reason);
      }
      return;
    }

    L.time -= dt;
    if (L.time <= 0) { L.time = 0; loseLevel('Time expired before you reached the target score.'); return; }
    if (L.time <= 10) {
      const sec = Math.ceil(L.time);
      if (sec < L.lastTickSec) {
        L.lastTickSec = sec;
        sfx.tick(sec <= 3);
      }
    }

    L.slowT = Math.max(0, L.slowT - dt);
    L.surgeT = Math.max(0, L.surgeT - dt);
    L.startBanner = Math.max(0, L.startBanner - dt);
    switches.forEach((s) => { s.cool = Math.max(0, s.cool - dt); });

    if (cfg.strobe && !reducedFx) {
      if (G.strobe > 0) G.strobe -= dt;
      else {
        G.strobeCd -= dt;
        if (G.strobeCd <= 0) { G.strobe = 1.2; G.strobeCd = rnd(8, 14); fltCenter('LIGHTS FLICKER!', '#ffd166'); }
      }
    } else if (reducedFx) {
      G.strobe = 0;
    }

    updatePlayer(dt);
    updateOpp(dt);
    clampPositions();
    const pHpPct = Math.max(0, player.hp);
    const oHpPct = (1 - Math.min(1, L.score / cfg.target)) * 100;
    L.pHpTrail = L.pHpTrail > pHpPct ? Math.max(pHpPct, L.pHpTrail - dt * 26) : pHpPct;
    L.oHpTrail = L.oHpTrail > oHpPct ? Math.max(oHpPct, L.oHpTrail - dt * 26) : oHpPct;
  }

  /* ---------------------------------------------------------------
     Rendering: fencers
  --------------------------------------------------------------- */
  function getPose(f, who) {
    let ang = -0.12, ext = 6, lean = 0, hy = 6, glow = null;
    if (who === 'player') {
      if (f.state === 'block') { ang = DIR_ANG[f.dir] * 1.4; ext = -4; lean = -4; hy = DIR_ANG[f.dir] * 32; glow = DIR_COL[f.dir]; }
      else if (f.state === 'special') { ang = -0.9; ext = 0; lean = -2; hy = -6; glow = '#ffffff'; }
      else if (f.state === 'attack') {
        if (f.atkT < 0.1) { ext = -12; ang = DIR_ANG[f.dir] * 0.6; lean = -6; hy = DIR_ANG[f.dir] * 30; }
        else { ext = ARM_ATK; ang = DIR_ANG[f.dir] * 0.9; lean = 14; hy = DIR_ANG[f.dir] * 30; glow = DIR_COL[f.dir]; }
      }
      else if (f.state === 'stunned') { ext = -6; ang = 0.6; lean = -12; hy = 14; }
      else if (f.state === 'blockRecover') { ang = 0.1; ext = 0; hy = 8; }
    } else {
      if (f.state === 'telegraph') { ang = DIR_ANG[f.shown] * 1.5; ext = -14; lean = -8; hy = DIR_ANG[f.shown] * 32; glow = DIR_COL[f.shown]; }
      else if (f.state === 'strike') { ext = ARM_ATK; ang = DIR_ANG[f.dir] * 0.9; lean = 14; hy = DIR_ANG[f.dir] * 30; glow = DIR_COL[f.dir]; }
      else if (f.state === 'stagger') { ang = 0.95; ext = -6; lean = -14; hy = 16; }
      else if (f.state === 'hitstun') { ang = 0.7; ext = -8; lean = -20; hy = 14; }
      else if (f.guardT > 0) { ang = DIR_ANG[f.guardDir] * 1.4; ext = -4; lean = -4; hy = DIR_ANG[f.guardDir] * 32; glow = '#e8f1ff'; }
    }
    return { ang: ang, ext: ext, lean: lean, hy: hy, glow: glow };
  }

  function limb(x1, y1, x2, y2, x3, y3, col, w) {
    ctx.strokeStyle = '#7a88a6'; ctx.lineWidth = w + 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
  }

  function drawFencer(f, who) {
    const s = f.face;
    const accent = who === 'player' ? PLAYER_ACCENT : OPP_ACCENT;
    const pose = getPose(f, who);
    const x = f.x + s * f.lungeVis * 0.6;
    const bob = f.state === 'idle' ? Math.sin(G.clock * 5 + (who === 'opp' ? 2 : 0)) * 2.2 : 0;
    const hipY = FLOOR_Y - 92 + bob;
    const hipX = x - s * 6;
    const stride = 26 + f.lungeVis * 0.5 + Math.sin(f.walk || 0) * 5;
    const lean = pose.lean * s;

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(x, FLOOR_Y + 5, 58 + f.lungeVis * 0.3, 9, 0, 0, TAU); ctx.fill();

    // body wire
    ctx.strokeStyle = 'rgba(160,175,200,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hipX - s * 14, hipY - 40);
    ctx.bezierCurveTo(hipX - s * 50, hipY - 10, hipX - s * 90, hipY + 30, hipX - s * 130, FLOOR_Y + 2); ctx.stroke();

    // legs
    const footB = x - s * (stride + 14);
    const footF = x + s * (stride + 8 + f.lungeVis * 0.5);
    limb(hipX - s * 4, hipY, hipX - s * stride * 0.55, hipY + 42, footB, FLOOR_Y, '#dfe6f2', 13);
    limb(hipX + s * 4, hipY, hipX + s * (stride * 0.8 + f.lungeVis * 0.3), hipY + 40, footF, FLOOR_Y, '#f2f5fb', 13);
    ctx.fillStyle = '#141b30';
    ctx.beginPath(); ctx.ellipse(footB + s * 6, FLOOR_Y - 3, 13, 5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(footF + s * 6, FLOOR_Y - 3, 13, 5, 0, 0, TAU); ctx.fill();

    // rear arm (raised)
    const sx = hipX + lean + s * 6, sy = hipY - 62;
    limb(sx - s * 8, sy + 4, sx - s * 24, sy - 10, sx - s * 30, sy - 30, '#e6ecf6', 9);
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(sx - s * 30, sy - 31, 6, 0, TAU); ctx.fill();

    // torso / jacket
    ctx.beginPath();
    ctx.moveTo(hipX - 17, hipY + 4); ctx.lineTo(hipX + 17, hipY + 4);
    ctx.lineTo(hipX + 16 + lean, hipY - 72); ctx.lineTo(hipX - 16 + lean, hipY - 72); ctx.closePath();
    const gj = ctx.createLinearGradient(hipX - 18, 0, hipX + 18, 0);
    gj.addColorStop(0, '#cfd8e8'); gj.addColorStop(0.5, '#ffffff'); gj.addColorStop(1, '#dfe6f2');
    ctx.fillStyle = gj; ctx.fill();
    ctx.strokeStyle = '#8e9bb5'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = accent; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hipX - 15 + lean * 0.4, hipY - 28); ctx.lineTo(hipX + 15 + lean * 0.4, hipY - 28); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,135,165,0.6)';
    ctx.beginPath(); ctx.moveTo(hipX + lean * 0.7, hipY - 70); ctx.lineTo(hipX + lean * 0.1, hipY); ctx.stroke();

    if (f.flash > 0) {
      ctx.fillStyle = 'rgba(255,70,90,' + Math.min(0.6, f.flash * 1.6) + ')';
      ctx.beginPath(); ctx.ellipse(hipX + lean * 0.5, hipY - 36, 24, 46, 0, 0, TAU); ctx.fill();
    }

    // head + mask
    const hx = hipX + lean + s * 2, hy = hipY - 92;
    ctx.fillStyle = '#e8eef8'; ctx.fillRect(hx - 6, hy + 10, 12, 12);
    ctx.save();
    ctx.beginPath(); ctx.arc(hx, hy, 16.5, 0, TAU); ctx.clip();
    ctx.fillStyle = '#cdd6e6'; ctx.fillRect(hx - 18, hy - 18, 36, 36);
    const mx = s > 0 ? hx - 2 : hx - 18;
    ctx.fillStyle = 'rgba(14,20,45,0.92)'; ctx.fillRect(mx, hy - 18, 20, 36);
    ctx.strokeStyle = 'rgba(190,205,230,0.6)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const lx = hx + s * (2 + i * 4);
      ctx.beginPath(); ctx.moveTo(lx, hy - 17); ctx.lineTo(lx, hy + 17); ctx.stroke();
    }
    for (let j = 0; j < 6; j++) {
      const ly = hy - 12 + j * 5;
      ctx.beginPath(); ctx.moveTo(mx, ly); ctx.lineTo(mx + 20, ly); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#9fb0cc'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(hx, hy, 16.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(hx - s * 8, hy - 8, 3, 0, TAU); ctx.fill();

    // sword arm
    const handX = sx + s * (26 + pose.ext);
    const handY = sy + pose.hy;
    const elbX = (sx + handX) / 2 - s * 4;
    const elbY = Math.max(sy, handY) + 12;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#7a88a6'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(elbX, elbY); ctx.lineTo(handX, handY); ctx.stroke();
    ctx.strokeStyle = '#f4f7fc'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(elbX, elbY); ctx.lineTo(handX, handY); ctx.stroke();

    // blade
    const tipX = handX + s * Math.cos(pose.ang) * BLADE;
    const tipY = handY + Math.sin(pose.ang) * BLADE;
    if (G.state === 'playing' && ((who === 'player' && f.state === 'attack' && f.atkT >= 0.08 && f.atkT <= 0.28) || (who === 'opp' && f.state === 'strike'))) {
      if (trails.length < 48) {
        trails.push({ x1: handX, y1: handY, x2: tipX, y2: tipY, col: pose.glow || accent, life: 0.14, max: 0.14 });
      }
    }
    ctx.save();
    if (pose.glow) { ctx.shadowColor = pose.glow; ctx.shadowBlur = 18; }
    ctx.strokeStyle = '#eaf2ff'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();
    if (pose.glow) {
      ctx.strokeStyle = pose.glow; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();
    }
    ctx.restore();
    // guard bell + glove
    ctx.fillStyle = '#cfd8e8'; ctx.beginPath(); ctx.arc(handX + s * 7, handY, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#6b7a99'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(handX, handY, 7, 0, TAU); ctx.fill();
  }

  /* ---------------------------------------------------------------
     Rendering: indicators, pads, effects
  --------------------------------------------------------------- */
  function drawText(t, x, y, size, col, align) {
    ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = align || 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(2,6,18,0.85)';
    ctx.strokeText(t, x, y);
    ctx.fillStyle = col; ctx.fillText(t, x, y);
  }

  function drawPads() {
    switches.forEach((s) => {
      const near = Math.abs(player.x - s.x) < PAD_RADIUS;
      const ready = s.cool <= 0;
      const active = (s.id === 'A' && L.slowT > 0) || (s.id === 'B' && L.surgeT > 0);
      const y = FLOOR_Y + 14;
      if (ready && !active) {
        const pulse = (G.clock * 1.4 + (s.id === 'B' ? 0.5 : 0)) % 1;
        ctx.save();
        ctx.globalAlpha = (1 - pulse) * 0.65;
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(s.x, y, 36 + pulse * 14, 10 + pulse * 5, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      if (ready || active) { ctx.shadowColor = s.col; ctx.shadowBlur = active ? 28 : 14; }
      ctx.fillStyle = active ? '#ffffff' : ready ? s.col : '#56627e';
      ctx.globalAlpha = ready || active ? 0.9 : 0.6;
      ctx.beginPath(); ctx.ellipse(s.x, y, 36, 10, 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#0a1330'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, y, 36, 10, 0, 0, TAU); ctx.stroke();
      drawText(s.id, s.x, y + 5, 13, '#0a1330');
      if (!ready) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(s.x - 30, y + 14, 60 * (1 - s.cool / cfg.swCool), 4);
        drawText(Math.ceil(s.cool) + 's', s.x, y + 32, 11, '#c9d3e3');
      } else {
        drawText(s.name, s.x, y + 30, 10, s.col);
        if (near) drawText('E: ' + s.name, s.x, y - 20, 13, '#ffffff');
      }
    });
  }

  function drawIndicators() {
    const o = opp;
    if (o.state === 'telegraph') {
      const d = o.shown, col = DIR_COL[d];
      const ix = o.x - 78, iy = ZONE_Y[d];
      const prog = Math.min(1, o.teleT / o.teleDur);
      const remaining = o.teleDur - o.teleT;
      const gl = ctx.createRadialGradient(ix, iy, 2, ix, iy, 46);
      gl.addColorStop(0, col); gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(G.clock * 22);
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(ix, iy, 46, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 4; ctx.strokeStyle = col;
      ctx.beginPath(); ctx.arc(ix, iy, 18, 0, TAU); ctx.stroke();
      const r = 18 + 62 * (1 - prog);
      const nowCue = cfg.cue && remaining <= cfg.blockWindow;
      ctx.lineWidth = 3; ctx.strokeStyle = nowCue ? '#6dffb0' : '#ffffff';
      ctx.beginPath(); ctx.arc(ix, iy, r, 0, TAU); ctx.stroke();
      if (o.feintFlash > 0) {
        const fp = 1 - o.feintFlash / 0.35;
        ctx.save();
        ctx.globalAlpha = 1 - fp;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(ix, iy, 20 + fp * 54, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      drawText(d.toUpperCase(), ix, iy - 32, 18, col);
      if (cfg.hints) drawText('BLOCK ' + BLOCK_KEY[d] + (nowCue ? '  NOW!' : ''), ix, iy + 40, 15, nowCue ? '#6dffb0' : '#ffffff');
    }
    if (o.state === 'stagger') {
      const z = o.open, ix = o.x - 72, iy = ZONE_Y[z];
      const pulse = 20 + 4 * Math.sin(G.clock * 14);
      const ratio = clamp(o.t / Math.max(0.1, o.openDur || cfg.stagger), 0, 1);
      ctx.save();
      ctx.shadowColor = '#6dffb0'; ctx.shadowBlur = 20;
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(109,255,176,0.28)';
      ctx.beginPath(); ctx.arc(ix, iy, pulse + 8, 0, TAU); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = '#6dffb0';
      ctx.beginPath(); ctx.arc(ix, iy, pulse, 0, TAU); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = ratio < 0.3 ? '#ffd166' : '#6dffb0';
      ctx.beginPath(); ctx.arc(ix, iy, pulse + 8, -Math.PI / 2, -Math.PI / 2 + TAU * ratio); ctx.stroke();
      ctx.restore();
      drawText('OPEN', ix, iy - 30, 16, '#6dffb0');
      if (cfg.hints) drawText('ATTACK ' + ATTACK_KEY[z], ix, iy + 42, 14, '#ffffff');
      if (!strikeConnects(player, opp, z, 0)) drawText('STEP IN  >>', ix - 6, iy + 60, 14, '#ffd166');
    }
    // player's guard visuals
    const p = player;
    if (p.state === 'block') {
      const gx = p.x + 66, gy = ZONE_Y[p.dir];
      ctx.save();
      ctx.shadowColor = DIR_COL[p.dir]; ctx.shadowBlur = 18;
      ctx.lineWidth = 6; ctx.strokeStyle = DIR_COL[p.dir];
      ctx.beginPath(); ctx.arc(gx - 26, gy, 34, -0.9, 0.9); ctx.stroke();
      ctx.restore();
    } else if (p.state === 'special') {
      ctx.save();
      ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 24;
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(G.clock * 25);
      ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(p.x + 8, FLOOR_Y - 100, 86, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(160,215,255,0.15)'; ctx.fill();
      ctx.restore();
    }
    // slow lights tint & power surge aura
    if (L.slowT > 0) {
      drawText('SLOWED ' + L.slowT.toFixed(1) + 's', opp.x, FLOOR_Y - 265, 14, '#7cf4ff');
    }
    if (L.surgeT > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ffe27a';
      ctx.shadowBlur = 18;
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(G.clock * 14);
      ctx.beginPath();
      ctx.ellipse(p.x, FLOOR_Y - 108, 42, 106, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      const bw = 64, bx = p.x - bw / 2, by = FLOOR_Y - 252;
      ctx.fillStyle = 'rgba(6,11,26,0.75)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(bx, by, bw * Math.min(1, L.surgeT / SURGE_DUR), 5);
      drawText('SURGE ' + L.surgeT.toFixed(1) + 's', p.x, by - 6, 13, '#ffe27a');
    }
  }

  function drawTrainingClock() {
    const cx = W / 2 + 200, cy = 80;
    const elapsed = L ? Math.max(0, cfg.time - L.time) : G.clock;
    const secAng = (elapsed / 60) * TAU - Math.PI / 2;
    const minAng = (elapsed / 3600) * TAU - Math.PI / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1b2742';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(minAng) * 14, cy + Math.sin(minAng) * 14); ctx.stroke();
    ctx.strokeStyle = '#2fa8ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(secAng) * 20, cy + Math.sin(secAng) * 20); ctx.stroke();
    ctx.restore();
  }

  function drawArenaFlashes() {
    if (!flashes.length || reducedFx) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    flashes.forEach((f) => {
      const a = clamp(f.life / 0.2, 0, 1);
      const gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 18);
      gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(f.x, f.y, 18, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }

  function drawChampDynamic() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const sx = i ? 700 : 260;
      const ang = Math.sin(G.clock * 0.8 + i * 2) * 0.25;
      const tx = sx + Math.tan(ang) * 430;
      const gr = ctx.createLinearGradient(sx, 0, tx, 430);
      gr.addColorStop(0, 'rgba(120,190,255,0.30)'); gr.addColorStop(1, 'rgba(120,190,255,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(sx - 8, 0); ctx.lineTo(sx + 8, 0); ctx.lineTo(tx + 95, 440); ctx.lineTo(tx - 95, 440); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawTrails() {
    if (!trails.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    trails.forEach((tr) => {
      const a = Math.max(0, tr.life / tr.max);
      ctx.globalAlpha = a * 0.48;
      ctx.strokeStyle = tr.col;
      ctx.lineWidth = 2 + a * 5;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }

  function drawFloats() {
    floats.forEach((f) => {
      ctx.globalAlpha = Math.min(1, f.life / (f.max * 0.5));
      drawText(f.text, f.x, f.y, f.size, f.col);
    });
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (G.shake > 0.3) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    ctx.drawImage(bg, 0, 0);
    if (G.levelIdx === 0) drawTrainingClock();
    if (G.levelIdx === 2) drawChampDynamic();
    drawArenaFlashes();
    drawPads();
    drawTrails();
    drawFencer(opp, 'opp');
    drawFencer(player, 'player');
    ctx.restore();
    if (G.state === 'playing' && !G.pending && L && L.time <= 10) {
      const pulse = reducedFx ? 0.24 : (0.14 + 0.16 * Math.abs(Math.sin(G.clock * 4.5)));
      const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.38, W / 2, H / 2, H * 0.92);
      vg.addColorStop(0, 'rgba(255,60,80,0)');
      vg.addColorStop(1, 'rgba(255,60,80,' + pulse.toFixed(3) + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }
    if (G.strobe > 0 && !reducedFx) {
      ctx.fillStyle = 'rgba(0,0,10,' + (Math.sin(G.clock * 38) > 0 ? 0.72 : 0.15) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.save();
    if (G.shake > 0.3) ctx.translate((Math.random() - 0.5) * G.shake * 0.5, (Math.random() - 0.5) * G.shake * 0.5);
    drawIndicators();
    drawParticles();
    ctx.restore();
    drawFloats();
    if (G.state === 'playing' && !G.pending && L && L.startBanner > 0) {
      const alpha = Math.min(1, L.startBanner / 0.45);
      const phrase = L.startBanner > 0.65 ? 'EN GARDE!' : 'FENCE!';
      const col = L.startBanner > 0.65 ? '#bfe6ff' : '#6dffb0';
      ctx.save();
      ctx.globalAlpha = alpha;
      drawText(phrase, W / 2, 132, 34, col);
      ctx.restore();
    }
    if (G.pending && G.state === 'playing') {
      const isWin = G.pending.type === 'win';
      const label = isWin ? (G.levelIdx === 2 ? 'CHAMPION!' : 'MATCH WON!') : 'DEFEAT';
      const accent = isWin ? (G.levelIdx === 2 ? '#ffe27a' : '#6dffb0') : '#ff5a6e';
      ctx.save();
      ctx.fillStyle = 'rgba(4,8,20,0.68)';
      ctx.fillRect(0, H / 2 - 48, W, 96);
      ctx.fillStyle = accent;
      ctx.fillRect(0, H / 2 - 48, W, 3);
      ctx.fillRect(0, H / 2 + 45, W, 3);
      drawText(label, W / 2, H / 2 + 12, 46, accent);
      ctx.restore();
    }
    if (G.state === 'playing') {
      drawText(cfg.arena.toUpperCase(), 16, 26, 13, 'rgba(201,211,227,0.75)', 'left');
      if (L && L.streak >= 2) {
        const sc = L.streak >= 6 ? '#6dffb0' : L.streak >= 4 ? '#ffd166' : '#4cc9ff';
        const bw = 136, bx = W / 2 - bw / 2, by = 14;
        ctx.save();
        ctx.fillStyle = 'rgba(6,11,26,0.78)';
        rr(ctx, bx, by, bw, 28, 14);
        ctx.fill();
        ctx.strokeStyle = sc;
        ctx.lineWidth = 2;
        ctx.stroke();
        drawText(L.streak + 'x STREAK', W / 2, by + 19, 13, sc);
        ctx.restore();
      }
    }
  }

  /* ---------------------------------------------------------------
     HUD
  --------------------------------------------------------------- */
  const lampEls = {};
  const kbdEls = {};
  function cacheLamps() {
    DIRS.forEach((d) => {
      const cap = d.charAt(0).toUpperCase() + d.slice(1);
      lampEls['atk' + d] = $('atk' + cap);
      lampEls['def' + d] = $('def' + cap);
    });
    document.querySelectorAll('kbd[data-key]').forEach((el) => {
      const code = el.getAttribute('data-key');
      if (code) kbdEls[code] = el;
    });
  }
  function setKeyActive(code, active) {
    const el = kbdEls[code];
    if (el) el.classList.toggle('active', !!active);
  }
  function clearActiveKeys() {
    Object.keys(kbdEls).forEach((code) => kbdEls[code].classList.remove('active'));
  }
  function setLamp(el, onFlag) { if (el) el.classList.toggle('on', !!onFlag); }

  function switchChip(id, sw, activeFlag, label, activeT) {
    const el = $(id);
    if (!el) return;
    if (!sw) { el.textContent = label.charAt(0) + ' - offline (Level 2+)'; el.className = 'swchip'; return; }
    if (activeFlag) { el.textContent = label + ' - ACTIVE ' + activeT.toFixed(1) + 's'; el.className = 'swchip active'; }
    else if (sw.cool > 0) { el.textContent = label + ' - recharging ' + Math.ceil(sw.cool) + 's'; el.className = 'swchip cool'; }
    else { el.textContent = label + ' - READY (stand on pad, press E)'; el.className = 'swchip ready'; }
  }

  function updateHUD() {
    if (!L || !player) return;
    setW('pHp', player.hp);
    setW('pHpTrail', L.pHpTrail);
    setW('pSt', player.stamina / cfg.staminaMax * 100);
    const stBar = $('pStBar');
    if (stBar) stBar.classList.toggle('low', player.stamina < cfg.atkCost || (cfg.blkCost > 0 && player.stamina < cfg.blkCost));
    const oPct = (1 - Math.min(1, L.score / cfg.target)) * 100;
    setW('oHp', oPct);
    setW('oHpTrail', L.oHpTrail);
    setW('prog', Math.min(1, L.score / cfg.target) * 100);
    setText('pScore', L.score);
    setText('oScore', L.opp);
    setText('timer', fmtTime(L.time));
    const t = $('timer'); if (t) t.classList.toggle('warn', L.time <= 10 && G.state === 'playing');
    setText('totalScore', totalNow());
    setText('specials', player.specials);

    const o = opp;
    const incoming = (o.state === 'telegraph' || o.state === 'strike') ? (o.state === 'telegraph' ? o.shown : o.dir) : null;
    DIRS.forEach((d) => {
      setLamp(lampEls['atk' + d], incoming === d);
      setLamp(lampEls['def' + d], (player.state === 'block' && player.dir === d) || player.state === 'special');
    });
    let msg = 'Wait for the opponent...';
    if (o.state === 'telegraph') msg = 'INCOMING ' + o.shown.toUpperCase() + ' - block with ' + BLOCK_KEY[o.shown];
    else if (o.state === 'strike') msg = 'STRIKE!';
    else if (o.state === 'stagger') msg = 'OPENING at ' + o.open.toUpperCase() + ' - attack with ' + ATTACK_KEY[o.open];
    else if (o.state === 'idle') msg = 'Opponent repositioning. Stay ready.';
    setText('incoming', msg);

    switchChip('swA', switches[0], L.slowT > 0, 'A: SLOW LIGHTS', L.slowT);
    switchChip('swB', switches[1], L.surgeT > 0, 'B: POWER SURGE', L.surgeT);
  }

  /* ---------------------------------------------------------------
     Screens / flow
  --------------------------------------------------------------- */
  const SCREENS = ['menu', 'intro', 'complete', 'gameover', 'victory', 'paused'];
  const SCREEN_FOCUS = {
    menu: 'btnStart',
    intro: 'btnBegin',
    complete: 'btnNext',
    gameover: 'btnRetry',
    victory: 'btnPlayAgain',
    paused: 'btnResume'
  };
  function showScreen(name) {
    const ov = $('overlay');
    if (ov) ov.classList.toggle('hidden', !name);
    SCREENS.forEach((s) => { const e = $('screen-' + s); if (e) e.classList.toggle('hidden', s !== name); });
    if (name && SCREEN_FOCUS[name]) {
      const target = $(SCREEN_FOCUS[name]);
      if (target && !target.disabled && typeof target.focus === 'function') {
        target.focus();
      }
    } else if (!name && document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    syncTopBar();
  }

  function refreshMenu() {
    document.querySelectorAll('.lvl-btn').forEach((b) => {
      const i = parseInt(b.getAttribute('data-level'), 10);
      const locked = i + 1 > G.unlocked;
      b.disabled = locked;
      b.classList.toggle('locked', locked);
      const meta = $('lvlMeta' + i);
      if (locked) {
        const hint = 'Locked — clear Level ' + i;
        b.setAttribute('title', hint);
        if (meta) meta.textContent = '\uD83D\uDD12 Clear L' + i;
      } else {
        b.removeAttribute('title');
        if (meta) meta.textContent = G.levelBest[i] > 0 ? 'Best: ' + G.levelBest[i] : 'Unlocked';
      }
    });
    setText('bestScore', G.best);
  }

  function openMenu() {
    G.state = 'menu';
    setupLevel(0);
    refreshMenu();
    showScreen('menu');
  }

  function goIntro(idx) {
    setupLevel(idx);
    G.state = 'intro';
    setText('introLevel', 'LEVEL ' + cfg.id + ' OF 3');
    setText('introName', cfg.name);
    setText('introDiff', cfg.diff);
    const idiff = $('introDiff');
    if (idiff) idiff.className = 'chip ' + cfg.diff.toLowerCase();
    setText('introArena', cfg.arena);
    setText('introTarget', cfg.target);
    setText('introTime', fmtTime(cfg.time));
    const ul = $('introList');
    if (ul) ul.innerHTML = cfg.brief.map((t) => '<li>' + t + '</li>').join('');
    showScreen('intro');
  }

  function resetInput() {
    keys.clear();
    clearActiveKeys();
  }
  function beginPlay() {
    G.state = 'playing';
    resetInput();
    last = 0;
    showScreen(null);
    sfx.bell();
  }

  function restartLevel() {
    setupLevel(G.levelIdx);
    resetInput();
    last = 0;
    G.state = 'playing';
    showScreen(null);
    sfx.bell();
  }

  function startRun(idx) {
    G.bank = [0, 0, 0];
    goIntro(idx);
  }

  function nextLevel() {
    goIntro(Math.min(2, G.levelIdx + 1));
  }

  function pauseGame() {
    if (G.state !== 'playing') return;
    G.state = 'paused';
    resetInput();
    showScreen('paused');
  }
  function resumeGame() {
    if (G.state !== 'paused') return;
    G.state = 'playing';
    last = 0;
    showScreen(null);
  }

  function finishWin() {
    const timeBonus = Math.floor(L.time) * 2;
    const hpBonus = Math.max(0, Math.floor(player.hp));
    const gained = L.score + timeBonus + hpBonus;
    G.bank[G.levelIdx] = gained;
    if (gained > G.levelBest[G.levelIdx]) G.levelBest[G.levelIdx] = gained;
    const total = bankSum();
    G.unlocked = Math.max(G.unlocked, Math.min(3, G.levelIdx + 2));
    if (total > G.best) G.best = total;
    saveProgress();
    resetInput();
    const accuracy = L.attacks > 0 ? Math.round((L.hits / L.attacks) * 100) + '%' : '\u2014';
    if (G.levelIdx === 2) {
      setText('vLevelScore', L.score);
      setText('vTimeBonus', timeBonus);
      setText('vHealthBonus', hpBonus);
      setText('vBlocks', L.blocks + ' / ' + L.perfects);
      setText('vAccuracy', accuracy);
      setText('vStreak', L.bestStreak);
      setText('vDamage', L.damageTaken);
      setText('vTotal', total);
      G.state = 'victory';
      showScreen('victory');
      sfx.fanfare();
    } else {
      setText('cTitle', cfg.name + ' cleared!');
      setText('cLevelScore', L.score);
      setText('cTimeBonus', timeBonus);
      setText('cHealthBonus', hpBonus);
      setText('cBlocks', L.blocks + ' / ' + L.perfects);
      setText('cAccuracy', accuracy);
      setText('cStreak', L.bestStreak);
      setText('cDamage', L.damageTaken);
      setText('cTotal', total);
      setText('btnNext', 'Next: ' + LEVELS[G.levelIdx + 1].name);
      G.state = 'complete';
      showScreen('complete');
      sfx.fanfare();
    }
  }

  function finishLose(reason) {
    resetInput();
    setText('goReason', reason || 'You lost the match.');
    setText('goScore', L.score + ' / ' + cfg.target);
    G.state = 'gameover';
    showScreen('gameover');
  }

  function primaryAction() {
    switch (G.state) {
      case 'menu': startRun(0); break;
      case 'intro': beginPlay(); break;
      case 'complete': nextLevel(); break;
      case 'gameover': restartLevel(); break;
      case 'victory': startRun(0); break;
      case 'paused': resumeGame(); break;
    }
  }

  /* ---------------------------------------------------------------
     Input
  --------------------------------------------------------------- */
  const ACTION_KEYS = {
    KeyA: 'block-high', KeyD: 'block-mid', KeyF: 'block-low',
    KeyJ: 'atk-high', KeyK: 'atk-mid', KeyL: 'atk-low',
    Space: 'special'
  };

  window.addEventListener('keydown', function (e) {
    const k = e.code;
    const onBtn = !!(e.target && e.target.closest && e.target.closest('button'));
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) >= 0) e.preventDefault();
    if (k === 'Space' && !onBtn) e.preventDefault();
    keys.add(k);
    setKeyActive(k, true);
    if (e.repeat) return;
    if (k === 'Escape') {
      if (G.state === 'playing') pauseGame(); else if (G.state === 'paused') resumeGame();
      return;
    }
    if (k === 'Enter') {
      if (onBtn && G.state !== 'playing') return;
      primaryAction();
      return;
    }
    if (G.state !== 'playing') return;
    if (k === 'Space' && onBtn) return;
    if (ACTION_KEYS[k]) tryAction(ACTION_KEYS[k]);
    else if (k === 'KeyE') activateSwitch();
  });
  window.addEventListener('keyup', function (e) { keys.delete(e.code); setKeyActive(e.code, false); });
  window.addEventListener('blur', function () { keys.clear(); clearActiveKeys(); if (G.state === 'playing') pauseGame(); });

  on('btnStart', function () { startRun(0); });
  document.querySelectorAll('.lvl-btn').forEach((b) => {
    b.addEventListener('click', function () { startRun(parseInt(b.getAttribute('data-level'), 10)); });
  });
  on('btnBegin', beginPlay);
  on('btnNext', nextLevel);
  on('btnReplay', function () { goIntro(G.levelIdx); });
  on('btnMenu1', openMenu);
  on('btnRetry', restartLevel);
  on('btnRestartAll', function () { startRun(0); });
  on('btnMenu2', openMenu);
  on('btnPlayAgain', function () { startRun(0); });
  on('btnMenu3', openMenu);
  on('btnResume', resumeGame);
  on('btnRestartLevel', restartLevel);
  on('btnMenu4', openMenu);
  on('pauseBtn', function () { if (G.state === 'playing') pauseGame(); else if (G.state === 'paused') resumeGame(); });
  on('restartBtn', function () {
    if (G.state === 'playing' || G.state === 'paused' || G.state === 'gameover') restartLevel();
    else if (G.state === 'menu') startRun(0);
  });
  on('muteBtn', function () {
    muted = !muted;
    savePrefs();
    syncTopBar();
  });
  on('fxBtn', function () {
    reducedFx = !reducedFx;
    if (reducedFx) { G.strobe = 0; G.shake = 0; flashes = []; }
    savePrefs();
    syncTopBar();
  });

  // Optional on-screen touch/click controls
  let touchOpen = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  function syncTouchPad() {
    const pad = $('touchPad'), btn = $('touchToggle');
    if (pad) pad.classList.toggle('hidden', !touchOpen);
    if (btn) {
      btn.textContent = 'Touch Pad: ' + (touchOpen ? 'On' : 'Off');
      btn.setAttribute('aria-pressed', touchOpen ? 'true' : 'false');
    }
  }
  on('touchToggle', function () {
    touchOpen = !touchOpen;
    syncTouchPad();
  });
  document.querySelectorAll('.tp-btn').forEach((btn) => {
    const hold = btn.getAttribute('data-hold');
    const act = btn.getAttribute('data-act');
    if (hold) {
      const start = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        keys.add(hold);
        setKeyActive(hold, true);
      };
      const stop = () => {
        keys.delete(hold);
        setKeyActive(hold, false);
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    } else if (act) {
      btn.addEventListener('click', function () {
        if (G.state !== 'playing') return;
        if (act === 'switch') activateSwitch();
        else tryAction(act);
      });
    }
  });
  syncTouchPad();

  /* ---------------------------------------------------------------
     Main loop
  --------------------------------------------------------------- */
  let last = 0;
  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (G.state === 'playing') update(dt);
    else G.clock += dt;
    render();
    updateHUD();
    requestAnimationFrame(frame);
  }

  loadProgress();
  cacheLamps();
  setupLevel(0);
  refreshMenu();
  showScreen('menu');
  requestAnimationFrame(frame);

  // Test hook (only active when a test harness sets window.__FR_TEST)
  if (window.__FR_TEST) {
    window.__FR_TEST.api = {
      G: G, keys: keys, tryAction: tryAction, activateSwitch: activateSwitch,
      get L() { return L; }, get player() { return player; }, get opp() { return opp; },
      get cfg() { return cfg; }, get switches() { return switches; },
      strikeConnects: strikeConnects, primaryAction: primaryAction, pauseGame: pauseGame, resumeGame: resumeGame
    };
  }
})();