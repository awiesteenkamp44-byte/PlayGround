import { RACE, createRacer, launchRacer, stepRacer, shiftUp, activateNos } from './physics.js';
import { SEASON, PAINTS, PLAYER_BASE, UPGRADES, OPPONENTS, HOWTO_STEPS, ERA_CARS } from './data.js';
import { carSvg, playerCarSvg } from './car.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const fmtCash = (n) => `R ${Math.floor(n).toLocaleString('af-ZA')}`;
const fmtTime = (n) => Number.isFinite(n) ? n.toFixed(3) : '00.000';

const STORAGE_KEY = 'vlampoor_save_v1';
const freshState = () => ({ cash: 2500, upgrades: { enjin: 0, turbo: 0, bande: 0, gewig: 0, stikstof: 0 }, paint: PAINTS[0].id, defeated: [], runs: 0, best: null, sound: false });
let state = freshState();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && saved.upgrades && Array.isArray(saved.defeated)) state = { ...freshState(), ...saved, upgrades: { ...freshState().upgrades, ...saved.upgrades } };
} catch { /* a damaged save starts fresh */ }

const view = { screen: 'home', opponent: null, sim: null, ai: null, raceRAF: 0, prevFrame: 0, gasHeld: false, started: false, result: null, audio: null, toastTimer: 0, keys: new Set(), gamepadRAF: 0, gamepadWas: {}, lastGamepadButtons: {}, raceElapsed: 0 };

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* private browsing */ }
  updateWallet();
}
function updateWallet() {
  $('#cash-value').textContent = fmtCash(state.cash);
  $('#garage-cash').textContent = fmtCash(state.cash);
  $('#race-cash').textContent = fmtCash(state.cash);
}
function setScreen(name) {
  $$('.screen').forEach((el) => el.classList.toggle('hidden', el.id !== `screen-${name}`));
  view.screen = name;
  if (name !== 'race') stopGamepadPoll();
  if (name === 'garage') renderGarage();
  if (name === 'rivals') renderRivals();
  if (name === 'home') $('#home-car').innerHTML = playerCarSvg(state.paint);
  window.scrollTo(0, 0);
}
function toast(text) {
  const box = $('#toast');
  box.textContent = text;
  box.classList.add('show');
  clearTimeout(view.toastTimer);
  view.toastTimer = setTimeout(() => box.classList.remove('show'), 1850);
}
function currentLevels() {
  return Object.fromEntries(UPGRADES.map((u) => [u.id, state.upgrades[u.id] || 0]));
}
function photoFilter(paintId) {
  const filters = {
    oranje: 'saturate(1.16) contrast(1.05)',
    groen: 'hue-rotate(78deg) saturate(1.22) contrast(1.05)',
    blou: 'hue-rotate(188deg) saturate(1.2) contrast(1.05)',
    rooi: 'hue-rotate(-18deg) saturate(1.24) contrast(1.05)',
    swart: 'grayscale(.65) brightness(.76) contrast(1.12)',
    room: 'sepia(.26) saturate(.82) brightness(1.05)',
  };
  return filters[paintId] || filters.oranje;
}
function playerParams() {
  const levels = currentLevels();
  const value = (id) => UPGRADES.find((u) => u.id === id).values[levels[id]];
  const nos = value('stikstof');
  return { torque: value('enjin'), mass: value('gewig'), grip: value('bande'), turboMult: value('turbo'), nosMult: nos.mult, nosCapacity: nos.cap };
}
function updateSpecs() {
  const p = playerParams();
  $('#spec-engine').innerHTML = `${p.torque} <i>NM</i>`;
  $('#spec-weight').innerHTML = `${p.mass.toLocaleString('af-ZA')} <i>KG</i>`;
  $('#spec-grip').innerHTML = `${p.grip.toFixed(2)} <i>G</i>`;
  $('#spec-nos').innerHTML = `${p.nosCapacity.toFixed(1)} <i>S</i>`;
}
function renderGarage() {
  updateWallet(); updateSpecs();
  $('#garage-car').innerHTML = `<img class="garage-photo" style="filter:${photoFilter(state.paint)}" src="${PLAYER_BASE.photo}" alt="Werklike ${PLAYER_BASE.model}" loading="eager"><span class="photo-stock garage-stock">WEBUYCARS · ${PLAYER_BASE.stock}</span>`;
  $('#home-car').innerHTML = playerCarSvg(state.paint);
  $('#garage-model').textContent = PLAYER_BASE.model.toUpperCase();
  $('#paint-options').innerHTML = PAINTS.map((p) => `<button class="paint-swatch ${p.id === state.paint ? 'selected' : ''}" style="background:${p.body}" title="${p.name}" aria-label="Verf: ${p.name}" data-action="paint" data-paint="${p.id}"></button>`).join('');
  $('#era-list').innerHTML = ERA_CARS.map((era) => `<div class="era-item" style="--era:${era.color}" title="${era.inspiration}"><b>${era.era} · ${era.label}</b><small>${era.inspiration}</small></div>`).join('');
  $('#upgrade-list').innerHTML = UPGRADES.map((u) => {
    const level = state.upgrades[u.id] || 0;
    const max = u.values.length - 1;
    const done = level >= max;
    const cost = u.costs[level];
    const current = u.valueLabel(u.values[level]);
    const next = done ? '' : ` → ${u.valueLabel(u.values[level + 1])}`;
    const icon = { engine: '⚙', turbo: '↗', tire: '◉', weight: '↓', nos: 'N₂O' }[u.icon];
    return `<div class="upgrade-row"><span class="upgrade-icon">${icon}</span><div class="upgrade-copy"><div class="upgrade-title">${u.name} <span class="upgrade-level">VLAK ${level}/${max}</span></div><div class="upgrade-meter">${Array.from({ length: max }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</div><div class="upgrade-value">${current}${next}</div></div><button class="buy-button ${done ? 'maxed' : ''}" data-action="buy" data-upgrade="${u.id}" ${done || state.cash < cost ? 'disabled' : ''}>${done ? 'MAKS' : `R ${cost.toLocaleString('af-ZA')}`}</button></div>`;
  }).join('');
}
function renderRivals() {
  updateWallet();
  const next = OPPONENTS.findIndex((o) => !state.defeated.includes(o.id));
  $('#rival-list').innerHTML = OPPONENTS.map((o, i) => {
    const defeated = state.defeated.includes(o.id);
    const unlocked = i === 0 || state.defeated.includes(OPPONENTS[i - 1].id);
    const locked = !unlocked;
    const current = i === next && !defeated;
    const label = defeated ? 'GEKLOP' : locked ? 'GESLUIT' : 'UITDAAG';
    const cls = `${locked ? 'locked' : 'available'} ${current ? 'current' : ''}`;
    return `<article class="rival-card ${cls}" style="--rival-color:${o.carSpec.body}"><div class="rival-card-top"><span>${String(i + 1).padStart(2, '0')} / 05</span><span class="rival-stars">${'★'.repeat(o.stars)}${'☆'.repeat(5 - o.stars)}</span></div><div class="rival-car-art"><img class="rival-photo" src="${o.carSpec.photo}" alt="Werklike ${o.model}" loading="lazy"><span class="photo-stock">WBC · ${o.carSpec.stock}</span></div><h3>${o.name}</h3><div class="rival-model">${o.model}</div><div class="rival-town">${o.town} · SA-HANDELSMOTOR</div><p class="rival-quote">“${o.quote}”</p><div class="rival-card-bottom"><span class="rival-reward">${defeated ? 'BEKERSWENNER' : `+ R ${o.reward.toLocaleString('af-ZA')}`}<small>${defeated ? 'UITGESKAKEL' : 'WENBELO-NING'}</small></span><button class="challenge-button" data-action="challenge" data-rival="${o.id}" ${locked || defeated ? 'disabled' : ''}>${label}</button></div></article>`;
  }).join('');
}

function buyUpgrade(id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up) return;
  const level = state.upgrades[id] || 0;
  if (level >= up.values.length - 1) return;
  const cost = up.costs[level];
  if (state.cash < cost) return toast('Jy het nie genoeg kontant nie. Wen ’n ren!');
  state.cash -= cost;
  state.upgrades[id] = level + 1;
  save(); renderGarage(); playTone('upgrade'); toast(`${up.name.toUpperCase()} OPGEGRADEER!`);
}

function openModal() {
  $('#modal-content').innerHTML = `<div class="howto-list">${HOWTO_STEPS.map((step) => `<article class="howto-item"><span class="howto-number">${step.key}</span><div><h3>${step.title}</h3><p>${step.text}</p><div class="howto-keys">${step.keys.map((key) => `<span>${key}</span>`).join('')}</div></div></article>`).join('')}<article class="howto-item"><span class="howto-number">PS</span><div><h3>PlayStation 4 / 5</h3><p>Koppel ’n DualShock 4 of DualSense-beheerder. R2 = gas, ✕ = skakel, ○ = stikstof. Android: draai die foon landskap toe; volg die volskerm-knoppie vir die beste aansig.</p><div class="howto-keys"><span>R2 GAS</span><span>✕ SKAKEL</span><span>○ NOS</span></div></div></article></div>`;
  $('#modal-layer').classList.remove('hidden');
}
function closeModal() { $('#modal-layer').classList.add('hidden'); }

function playTone(kind = 'click') {
  if (!state.sound) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!view.audio) view.audio = new Ctx();
    const ctx = view.audio;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    const now = ctx.currentTime;
    const preset = kind === 'shift' ? [540, 860, .08] : kind === 'nos' ? [120, 65, .28] : kind === 'green' ? [620, 880, .2] : kind === 'false' ? [330, 125, .35] : kind === 'win' ? [420, 880, .32] : kind === 'loss' ? [280, 150, .3] : [480, 580, .05];
    osc.type = kind === 'nos' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(preset[0], now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(35, preset[1]), now + preset[2]);
    gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(.07, now + .012); gain.gain.exponentialRampToValueAtTime(.0001, now + preset[2]);
    osc.start(now); osc.stop(now + preset[2] + .02);
  } catch { /* audio is optional */ }
}

function challenge(id) {
  const idx = OPPONENTS.findIndex((o) => o.id === id);
  const o = OPPONENTS[idx];
  if (!o) return;
  if (idx > 0 && !state.defeated.includes(OPPONENTS[idx - 1].id)) return toast('Klop eers die vorige uitdager.');
  view.opponent = o;
  setupRace();
  setScreen('race');
  startRace();
}

function setupRace() {
  view.sim = createRacer(playerParams());
  view.ai = createRacer(view.opponent.perf);
  view.prevFrame = 0; view.gasHeld = false; view.started = false; view.result = null; view.raceElapsed = 0;
  view.keys.clear();
  $('#distance-label').textContent = 'VOORBEGIN';
  $('#distance-value').innerHTML = '402 <small>M</small>';
  $('#progress-fill').style.width = '0%'; $('#opponent-progress').style.width = '0%';
  $('#progress-text').textContent = '0 / 402 M'; $('#race-timer').textContent = '00.000';
  $('#speed-read').textContent = '000'; $('#top-speed').textContent = '000'; $('#gear-read').textContent = 'N';
  $('#rpm-read').textContent = '1 050'; $('#rpm-bar').style.width = '0%'; $('#rpm-needle').style.left = '0%';
  $('#shift-feedback').textContent = 'SKAKEL IN DIE GROEN'; $('#nos-fill').style.height = '100%';
  $('#nos-left').innerHTML = `${playerParams().nosCapacity.toFixed(1)}<span>S</span>`;
  $('#tree-status').textContent = 'STAAN BY'; $('#tree-lights').querySelectorAll('.bulb').forEach((b) => b.classList.remove('lit'));
  $('#race-count').textContent = ''; $('#race-scene').classList.remove('shake');
  $$('.control-button').forEach((b) => b.classList.remove('pressed', 'active'));
  drawRaceScene();
}

function startRace() {
  cancelAnimationFrame(view.raceRAF);
  view.prevFrame = 0;
  view.raceRAF = requestAnimationFrame(raceFrame);
  startGamepadPoll();
  setTimeout(() => { if (view.screen === 'race' && !view.started) countdown(); }, 300);
}
function countdown() {
  if (view.started || view.screen !== 'race') return;
  const bulbs = ['amber-1', 'amber-2', 'amber-3'];
  let i = 0;
  $('#tree-status').textContent = 'KLAAR...';
  const tick = () => {
    if (view.screen !== 'race' || view.started) return;
    if (i < bulbs.length) {
      $(`#${bulbs[i]}`).classList.add('lit');
      $('#race-count').textContent = String(3 - i);
      playTone('click'); i++;
      setTimeout(tick, 560);
    } else {
      $('#race-count').textContent = '';
      const delay = 250 + Math.random() * 650;
      setTimeout(() => {
        if (view.screen !== 'race' || view.started) return;
        if (view.gasHeld) { falseStart(); return; }
        startGreen();
      }, delay);
    }
  };
  tick();
}
function startGreen() {
  view.started = true;
  $('#green-lamp').classList.add('lit'); $('#tree-status').textContent = 'GROEN!';
  view.greenAt = performance.now();
  // Both lanes use the same race clock; only reaction delay differs.
  view.ai.time = view.sim.time;
  playTone('green');
  setTimeout(() => { if (view.screen === 'race') $('#tree-status').textContent = view.sim.launched ? 'TREK!' : 'DRUK GAS'; }, 600);
  // Opponent has its own reaction interval and launch moment.
  const aiDelay = view.opponent.ai.reaction[0] + Math.random() * (view.opponent.ai.reaction[1] - view.opponent.ai.reaction[0]);
  view.aiDelay = aiDelay;
}
function falseStart() {
  if (view.result) return;
  view.started = true; view.result = 'false';
  $('#red-lamp').classList.add('lit'); $('#tree-status').textContent = 'ROOILIG!';
  $('#race-count').textContent = 'ROOI!'; $('#race-count').style.color = '#f05c45';
  playTone('false');
  setTimeout(() => finishRace(false, true), 750);
}

function gasDown() {
  if (view.screen !== 'race' || view.result) return;
  view.gasHeld = true;
  $('#gas-control').classList.add('pressed');
  if (view.started && !view.sim.launched) {
    view.sim.reaction = (performance.now() - view.greenAt) / 1000;
    launchRacer(view.sim, view.sim.time);
  }
}
function gasUp() {
  view.gasHeld = false;
  $('#gas-control')?.classList.remove('pressed');
}
function shiftAction() {
  if (view.screen !== 'race' || view.result || !view.sim?.launched) return;
  const res = shiftUp(view.sim);
  if (res.ok) {
    $('#shift-feedback').textContent = res.label;
    $('#shift-feedback').style.color = res.quality === 'perfect' ? '#82cf74' : res.quality === 'ok' ? '#e7b552' : '#ee7156';
    playTone('shift');
    if (res.quality === 'perfect') toast('PERFEKTE RAT! HUPSTOOT!');
    else if (res.quality === 'early') toast('TE VROEG — wag vir die groen strook.');
    else if (res.quality === 'late') toast('TE LAAT — moenie die rooilyn tref nie.');
  } else if (res.reason === 'max') toast('Jy is reeds in die hoogste rat.');
}
function nosAction() {
  if (view.screen !== 'race' || view.result || !view.sim) return;
  const res = activateNos(view.sim);
  if (res.ok) { $('#nos-control').classList.add('active'); playTone('nos'); toast('STIKSTOF! HOU DIE GAS PLAT!'); }
  else if (res.reason === 'gear') toast('Stikstof werk van tweede rat af.');
  else if (res.reason === 'empty') toast('Die stikstofbottel is leeg.');
}

function raceFrame(ts) {
  if (view.screen !== 'race') return;
  if (!view.prevFrame) view.prevFrame = ts;
  const dt = Math.min(0.05, (ts - view.prevFrame) / 1000 || 0.016);
  view.prevFrame = ts;
  view.raceElapsed += dt;
  const p = view.sim;
  const ai = view.ai;
  if (view.started && view.result !== 'false') {
    const playerActive = !!p.launched;
    if (!playerActive && view.gasHeld) {
      const reaction = (performance.now() - view.greenAt) / 1000;
      p.reaction = reaction;
      launchRacer(p, p.time);
      p.reaction = reaction;
      $('#tree-status').textContent = 'TREK!';
    }
    if (!ai.launched && (performance.now() - view.greenAt) / 1000 >= view.aiDelay) {
      ai.reaction = view.aiDelay;
      launchRacer(ai, ai.time);
      ai.reaction = view.aiDelay;
    }
    if (ai.launched && !ai.finished) {
      const jitter = view.opponent.ai.shiftJitter;
      const target = view.opponent.ai.shiftRpm + Math.sin(view.raceElapsed * 3.1) * jitter * .45;
      if (ai.gear < 5 && ai.rpm >= target && ai.shiftTimer <= 0) shiftUp(ai);
      if (ai.nosCapacity > 0 && ai.gear >= 2 && ai.dist >= view.opponent.ai.nosAt && ai.nosTimer <= 0 && ai.nosLeft > .05) activateNos(ai);
    }
    stepRacer(p, dt, p.launched && view.gasHeld);
    stepRacer(ai, dt, ai.launched);
    updateDash();
    if (p.finished || ai.finished) {
      // Compare both ETs; the first car across isn't necessarily the quickest.
      if (view.finishGrace == null) view.finishGrace = performance.now();
      if (p.finished && ai.finished) finishRace(true, false);
      else if (performance.now() - view.finishGrace > 2200) finishRace(true, false);
    }
  } else if (!view.started) {
    // Staging idle responds to gas without letting the car leave early.
    p.time += dt; p.rpm = p.rpm + ((view.gasHeld ? 3000 : 1050) - p.rpm) * Math.min(1, dt * 7);
    updateDash();
  }
  drawRaceScene();
  if (!view.result || view.result === 'false') view.raceRAF = requestAnimationFrame(raceFrame);
}

function updateDash() {
  const p = view.sim, ai = view.ai;
  $('#speed-read').textContent = String(Math.round(p.speed * 3.6)).padStart(3, '0');
  $('#top-speed').textContent = String(Math.round(p.topSpeed * 3.6)).padStart(3, '0');
  $('#gear-read').textContent = p.launched ? String(p.gear) : 'N';
  $('#rpm-read').textContent = Math.round(p.rpm).toLocaleString('af-ZA');
  const rpmPct = clamp(p.rpm / 8000 * 100, 0, 100);
  $('#rpm-bar').style.width = `${rpmPct}%`; $('#rpm-needle').style.left = `${rpmPct}%`;
  const dist = p.dist;
  $('#progress-fill').style.width = `${clamp(dist / RACE.DIST * 100, 0, 100)}%`;
  $('#opponent-progress').style.width = `${clamp(ai.dist / RACE.DIST * 100, 0, 100)}%`;
  $('#progress-text').textContent = `${Math.floor(dist)} / 402 M`;
  $('#distance-label').textContent = p.launched ? 'TOT DIE WENSTREEP' : 'VOORBEGIN';
  $('#distance-value').innerHTML = `${Math.max(0, Math.round(RACE.DIST - dist))} <small>M</small>`;
  $('#race-timer').textContent = p.launched ? fmtTime(p.time - p.launchTime) : '00.000';
  $('#nos-fill').style.height = `${clamp(p.nosLeft / playerParams().nosCapacity * 100, 0, 100)}%`;
  $('#nos-left').innerHTML = `${p.nosLeft.toFixed(1)}<span>S</span>`;
  if (p.nosActive) $('#nos-control').classList.add('active'); else $('#nos-control').classList.remove('active');
  if (p.atLimiter) $('#shift-feedback').textContent = 'ROOILYN! SKAKEL!';
  if (!p.launched) $('#shift-feedback').textContent = 'SKAKEL IN DIE GROEN';
  if (p.launched && p.gear === 5) $('#shift-feedback').textContent = 'HOOGSTE RAT';
}

function drawRaceScene() {
  const canvas = $('#race-canvas');
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) { canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr); }
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = rect.width, h = rect.height, t = view.raceElapsed || 0;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#a6603c'); sky.addColorStop(.50, '#e6a365'); sky.addColorStop(.71, '#d8a16b'); sky.addColorStop(1, '#594530'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  // Hot Karoo sun and layered koppies.
  ctx.fillStyle = '#efc67e'; ctx.beginPath(); ctx.arc(w * .78, h * .22, Math.min(w, h) * .105, 0, Math.PI * 2); ctx.fill();
  const hills = (y, color, seed, height) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h * y);
    for (let x = 0; x <= w + 12; x += 12) { const yy = h * y - Math.abs(Math.sin(x * .006 + seed) * Math.cos(x * .002 + seed * 2)) * h * height; ctx.lineTo(x, yy); }
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  };
  hills(.58, '#9a5c3a', .3, .17); hills(.63, '#75513a', 1.2, .13); hills(.69, '#564432', 2.4, .11);
  // Road gets wider at the viewer; track edge lines in dusty ochre.
  const playerProgress = view.sim ? view.sim.dist / RACE.DIST : 0;
  const aiProgress = view.ai ? view.ai.dist / RACE.DIST : 0;
  const horizon = h * .62, roadCenter = w * (.50 - (playerProgress - aiProgress) * .04);
  ctx.fillStyle = '#292923'; ctx.beginPath(); ctx.moveTo(roadCenter - w * .055, horizon); ctx.lineTo(roadCenter + w * .055, horizon); ctx.lineTo(w * 1.06, h); ctx.lineTo(-w * .06, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d4ab71'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(roadCenter - w * .055, horizon); ctx.lineTo(-w * .06, h); ctx.moveTo(roadCenter + w * .055, horizon); ctx.lineTo(w * 1.06, h); ctx.stroke();
  // Scrolling center dashes suggest speed, accelerating with player velocity.
  const speed = view.sim?.speed || 0;
  const scroll = (t * 52 + speed * 2) % 80;
  for (let y = horizon + scroll * .15; y < h; y += 55) {
    const p = (y - horizon) / (h - horizon);
    const dashW = 1 + p * 5, dashH = 3 + p * 13;
    ctx.fillStyle = '#f1ddb4aa'; ctx.fillRect(roadCenter - dashW / 2, y, dashW, dashH);
  }
  // Sparse fence posts and stylized scrub on roadside.
  for (let i = 0; i < 9; i++) {
    const y = horizon + ((i * 54 + scroll * .7) % (h - horizon)); const p = (y - horizon) / (h - horizon);
    const xL = roadCenter - (w * .055 + p * w * .52) - 10; const xR = roadCenter + (w * .055 + p * w * .52) + 10;
    const ht = 4 + p * 23;
    ctx.fillStyle = '#483828'; ctx.fillRect(xL, y - ht, 2 + p * 2, ht); ctx.fillRect(xR, y - ht, 2 + p * 2, ht);
    ctx.fillStyle = '#4c5733'; ctx.beginPath(); ctx.ellipse(xL - 4, y - ht, ht * .45, ht * .24, -.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(xR + 3, y - ht, ht * .4, ht * .2, .4, 0, Math.PI * 2); ctx.fill();
  }
  // The two original vector racers shrink toward the horizon.
  const paint = PAINTS.find((p) => p.id === state.paint) || PAINTS[0];
  const drawCar = (spec, lane, distance, isPlayer) => {
    const progress = clamp(distance / RACE.DIST, 0, 1);
    const perspective = .33 + progress * .67;
    const cw = (isPlayer ? Math.min(w * .40, 400) : Math.min(w * .31, 320)) * perspective;
    const ch = cw * .514;
    const x = roadCenter + lane * (w * (.24 + progress * .28)) - cw / 2;
    const y = horizon + (h - horizon) * (.20 + progress * .45) - ch * .53;
    const imageSpec = isPlayer ? { ...paint, number: PLAYER_BASE.number, model: PLAYER_BASE.model, shape: 'hatch' } : spec;
    const svg = carSvg(imageSpec);
    const img = getSvgImage(svg);
    if (img?.complete) { ctx.save(); ctx.globalAlpha = .58 + progress * .42; ctx.drawImage(img, x, y, cw, ch); ctx.restore(); }
  };
  drawCar(view.opponent?.carSpec || {}, -.53, aiProgress * RACE.DIST, false);
  drawCar(paint, .12, playerProgress * RACE.DIST, true);
  // Dust bloom grows under load / wheelspin.
  if (speed > 3 || (view.sim?.wheelspin || 0) > .1) {
    const x = roadCenter + w * .12, y = h * .88;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, 75 + speed * .3);
    grad.addColorStop(0, `rgba(232,187,126,${.18 + (view.sim?.wheelspin || 0) * .24})`); grad.addColorStop(1, 'rgba(232,187,126,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, 75 + speed * .3, 0, Math.PI * 2); ctx.fill();
  }
}
const svgCache = new Map();
function getSvgImage(svg) {
  if (svgCache.has(svg)) return svgCache.get(svg);
  const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; svgCache.set(svg, img); return img;
}

function finishRace(playerFinished, falseStartFlag) {
  if (view.result && view.result !== 'false') return;
  if (view.result === 'false' && !falseStartFlag) return;
  cancelAnimationFrame(view.raceRAF);
  gasUp();
  const p = view.sim, ai = view.ai;
  if (falseStartFlag) {
    view.result = 'done';
    showResult({ won: false, falseStart: true, et: null, speed: 0, reaction: 0, sixty: null, shifts: 0, nosUsed: 0, reward: 0 });
    return;
  }
  const won = p.finished && (!ai.finished || p.finishTime < ai.finishTime);
  const out = {
    won,
    et: p.finishTime != null ? p.finishTime - p.launchTime : (p.time - p.launchTime),
    speed: p.finishSpeed ?? p.speed,
    reaction: p.reaction ?? Math.max(0, (p.launchTime ? p.launchTime : 0)),
    sixty: p.sixtyFoot,
    shifts: p.perfectShifts,
    totalShifts: p.shifts,
    nosUsed: playerParams().nosCapacity - p.nosLeft,
    reward: won ? view.opponent.reward : 350,
  };
  view.result = 'done';
  if (won && !state.defeated.includes(view.opponent.id)) state.defeated.push(view.opponent.id);
  if (won) state.cash += out.reward;
  state.runs++;
  if (won && (state.best == null || out.et < state.best)) state.best = out.et;
  save();
  setTimeout(() => showResult(out), 500);
}

function showResult(out) {
  view.result = 'done';
  const idx = OPPONENTS.findIndex((o) => o.id === view.opponent?.id);
  $('#result-season').textContent = `${SEASON.name.toUpperCase()} · UITDAGING ${Math.max(1, idx + 1)}/5`;
  const title = out.falseStart ? ['ROOILIG.<br><em>JY WAS</em><br>TE GRETIG.', 'Voor die groen lig weggetrek! Die baan het geen genade nie. Wag vir die groen en probeer weer.'] : out.won ? ['DIE PAD<br><em>BEHOORT</em><br>AAN JOU.', view.opponent?.defeatLine || 'Die Karoo het jou naam gehoor. Nog ’n sleutel op jou sleutelring.'] : ['NOG NIE<br><em>JOU</em><br>BEKER.', view.opponent?.winLine || 'Die stof het nog nie gaan lê nie. Bou jou motor op en probeer weer.'];
  $('#result-badge').textContent = out.falseStart ? 'ROOILIG' : out.won ? 'WENNER' : 'NAASWENNER';
  $('#result-badge').classList.toggle('loss', !out.won);
  $('#result-kicker').textContent = out.falseStart ? 'VROEË WEGSPRING' : out.won ? 'DIE STOF HET GEVAL' : 'DIE REN IS NOG NIE VERBY NIE';
  $('#result-title').innerHTML = title[0]; $('#result-quote').textContent = title[1];
  $('#result-et').textContent = out.falseStart ? 'ROOI' : fmtTime(out.et);
  $('#result-trap').textContent = out.falseStart ? 'WAG VIR DIE GROEN LIG' : `${Math.round(out.speed * 3.6)} KM/H BY DIE WENSTREEP`;
  $('#result-reaction').textContent = out.falseStart ? '—' : `${fmtTime(out.reaction)} S`;
  $('#result-sixty').textContent = out.sixty == null ? '—' : `${fmtTime(out.sixty)} S`;
  $('#result-shifts').textContent = `${out.shifts || 0} / ${out.totalShifts || 4}`;
  $('#result-nos').textContent = `${(out.nosUsed || 0).toFixed(1)} S`;
  $('#reward-line').innerHTML = `+ ${fmtCash(out.reward)} <span>${out.won ? 'REN-BELO-NING' : out.falseStart ? 'GEEN BELO-NING' : 'DEELNAMEGELD'}</span>`;
  const done = state.defeated.length;
  $('#result-progress-text').textContent = `SEISOEN-VORDERING · ${done}/5`;
  $('#season-progress').style.width = `${done / 5 * 100}%`;
  const primary = $('#result-primary');
  if (out.won && done >= 5) { primary.querySelector('span').textContent = 'SEISOEN-WENNER · WEER SPEEL'; primary.dataset.action = 'replay-season'; }
  else { primary.querySelector('span').textContent = out.won ? 'VOLGENDE UITDAGING' : 'PROBEER WEER'; primary.dataset.action = out.won ? 'continue' : 'retry'; }
  setScreen('result');
  playTone(out.won ? 'win' : 'loss');
}

function continueCampaign() {
  const next = OPPONENTS.find((o) => !state.defeated.includes(o.id));
  if (next) { setScreen('rivals'); challenge(next.id); }
  else { state.defeated = []; save(); setScreen('garage'); toast('NU BEGIN DIE VOLGENDE SEISOEN!'); }
}
function retryRace() { if (view.opponent) challenge(view.opponent.id); else setScreen('rivals'); }
function quitRace() { cancelAnimationFrame(view.raceRAF); gasUp(); view.result = 'done'; setScreen('rivals'); }

function startGamepadPoll() {
  if (view.gamepadRAF) cancelAnimationFrame(view.gamepadRAF);
  const poll = () => {
    if (view.screen !== 'race') { view.gamepadRAF = 0; return; }
    const pad = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected);
    if (pad) {
      const b = pad.buttons;
      // Standard mappings: R2 = 7, X = 0, Circle = 1. L2 is also accepted for gas.
      const gas = (b[7]?.value || 0) > .08 || (b[6]?.value || 0) > .08 || !!b[7]?.pressed || !!b[6]?.pressed;
      const shift = !!b[0]?.pressed || !!b[12]?.pressed;
      const nos = !!b[1]?.pressed || !!b[13]?.pressed;
      if (gas && !view.gamepadWas.gas) gasDown();
      if (!gas && view.gamepadWas.gas) gasUp();
      if (shift && !view.gamepadWas.shift) shiftAction();
      if (nos && !view.gamepadWas.nos) nosAction();
      view.gamepadWas = { gas, shift, nos };
    } else if (view.gamepadWas.gas) { gasUp(); view.gamepadWas = {}; }
    view.gamepadRAF = requestAnimationFrame(poll);
  };
  view.gamepadRAF = requestAnimationFrame(poll);
}
function stopGamepadPoll() { if (view.gamepadRAF) cancelAnimationFrame(view.gamepadRAF); view.gamepadRAF = 0; view.gamepadWas = {}; }

function fullscreenLandscape() {
  const el = document.documentElement;
  if (window.matchMedia('(max-width: 760px)').matches) {
    const req = el.requestFullscreen?.();
    if (req?.then) req.then(() => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch {} }).catch(() => {});
  }
}

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target || target.disabled) return;
  const action = target.dataset.action;
  switch (action) {
    case 'home': setScreen('home'); break;
    case 'start': setScreen('garage'); break;
    case 'garage': setScreen('garage'); break;
    case 'rivals': setScreen('rivals'); break;
    case 'howto': openModal(); break;
    case 'close-modal': closeModal(); break;
    case 'paint': state.paint = target.dataset.paint; save(); renderGarage(); break;
    case 'buy': buyUpgrade(target.dataset.upgrade); break;
    case 'challenge': challenge(target.dataset.rival); break;
    case 'quit-race': quitRace(); break;
    case 'continue': continueCampaign(); break;
    case 'retry': retryRace(); break;
    case 'replay-season': state.defeated = []; save(); setScreen('garage'); break;
  }
});

$('#gas-control').addEventListener('pointerdown', (e) => { e.preventDefault(); $('#gas-control').setPointerCapture?.(e.pointerId); gasDown(); });
$('#gas-control').addEventListener('pointerup', (e) => { e.preventDefault(); gasUp(); });
$('#gas-control').addEventListener('pointercancel', gasUp);
$('#gas-control').addEventListener('lostpointercapture', gasUp);
$('#shift-control').addEventListener('pointerdown', (e) => { e.preventDefault(); shiftAction(); });
$('#nos-control').addEventListener('pointerdown', (e) => { e.preventDefault(); nosAction(); });

window.addEventListener('keydown', (e) => {
  if (e.repeat && ['Space', 'ArrowUp', 'KeyN'].includes(e.code)) return;
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  view.keys.add(e.code);
  if (e.code === 'Space') gasDown();
  if (e.code === 'ArrowUp' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') shiftAction();
  if (e.code === 'KeyN') nosAction();
  if (e.code === 'Escape' && !$('#modal-layer').classList.contains('hidden')) closeModal();
});
window.addEventListener('keyup', (e) => { view.keys.delete(e.code); if (e.code === 'Space') gasUp(); });
window.addEventListener('blur', gasUp);
window.addEventListener('resize', () => { if (view.screen === 'race') drawRaceScene(); });
window.addEventListener('gamepadconnected', () => { if (view.screen === 'race') startGamepadPoll(); toast('PLAYSTATION-BEHEERDER GEKOPPEL!'); });
window.addEventListener('gamepaddisconnected', () => toast('BEHEERDER ONTKOPPEL.'));
document.addEventListener('visibilitychange', () => { if (document.hidden) gasUp(); });

$('#sound-toggle').addEventListener('click', () => {
  state.sound = !state.sound; save();
  $('#sound-toggle').textContent = state.sound ? '♫' : '♩';
  $('#sound-toggle').title = state.sound ? 'Klank aan' : 'Klank af';
  $('#sound-toggle').setAttribute('aria-label', state.sound ? 'Klank aan' : 'Klank af');
  if (state.sound) playTone('click');
});

document.addEventListener('dblclick', (e) => { if (view.screen === 'race' && e.target.closest('.race-scene')) fullscreenLandscape(); });
// First user interaction may opt into Android landscape fullscreen; never force a rotation.
$('#screen-home').addEventListener('click', (e) => { if (e.target.closest('[data-action="start"]')) fullscreenLandscape(); }, { once: true });

updateWallet();
$('#home-car').innerHTML = playerCarSvg(state.paint);
renderGarage();
setScreen('home');
