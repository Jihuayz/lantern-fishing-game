// main.js — Lantern Pier game state and rules. One day on the pier: aim a
// cast at the shallows, mid-water or the deep channel, charge and throw,
// wait for the bite, hook inside the window, then reel against a tension
// line that snaps if you bully it. Sell the catch, buy better bait and
// tackle, and make the harbourmaster's 300-coin quota before the lanterns
// are lit at 19:00. Rendering lives in render.js; data in world.js.

import {
  BAITS, DAY_END, DAY_START, LINES, QUOTA, RODS, ZONE_NAMES,
  formatClock, makeRng, pickSpecies, rollWeight, skyPhase,
} from './world.js';
import { draw } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 14);
const shot = params.get('shot');
const rng = makeRng(seed * 7919 + 13);

export const W = 1280;
export const H = 720;
export const WATER_Y = 330;          // surface line in scene coordinates
export const PIER_X = 250;           // where the angler stands

export const G = {
  state: 'title',                    // title idle charging flying waiting bite reeling caught shop dayend
  time: 0,                           // seconds since load (animation clock)
  clock: DAY_START,                  // minutes into the day
  aim: 0.55,                         // 0..1 across the water
  power: 0,
  powerDir: 1,
  bobber: null,                      // {x, y, vx, vy, landed}
  biteTimer: 0,
  biteWindow: 0,
  nibbles: 0,
  fish: null,                        // hooked fish {species, kg, value, dist, stamina, surge, surgeTimer, x, y}
  tension: 0,
  reeling: false,
  shadows: [],                       // ambient fish silhouettes
  ripples: [],
  splashes: [],
  log: [],                           // catches, newest first
  coins: 25,
  earned: 0,                         // lifetime sold value (quota progress)
  baitIndex: 0,
  baitStock: [Infinity, 0, 0],
  rodIndex: 0,
  lineIndex: 0,
  message: '',
  messageTimer: 0,
  lastCatch: null,
  casts: 0,
  escaped: 0,
  best: null,
  shopCursor: 0,
  shake: 0,
  seed,
};

function zoneOf(aim) {
  return aim < 0.34 ? 0 : aim < 0.7 ? 1 : 2;
}

function say(text, seconds = 3.2) {
  G.message = text;
  G.messageTimer = seconds;
}

function advanceClock(minutes) {
  G.clock = Math.min(DAY_END, G.clock + minutes);
}

function spawnShadows() {
  G.shadows = [];
  for (let i = 0; i < 9; i++) {
    G.shadows.push({
      x: 330 + rng() * 520,
      depth: 0.15 + rng() * 0.8,
      dir: rng() < 0.5 ? -1 : 1,
      speed: 14 + rng() * 30,
      size: 0.5 + rng() * 1.1,
      phase: rng() * Math.PI * 2,
    });
  }
}

function resetDay() {
  G.clock = DAY_START;
  G.coins = 25;
  G.earned = 0;
  G.log = [];
  G.baitIndex = 0;
  G.baitStock = [Infinity, 0, 0];
  G.rodIndex = 0;
  G.lineIndex = 0;
  G.casts = 0;
  G.escaped = 0;
  G.best = null;
  G.lastCatch = null;
  G.fish = null;
  G.bobber = null;
  G.tension = 0;
  spawnShadows();
}

function startCast() {
  if (G.state !== 'idle') return;
  G.state = 'charging';
  G.power = 0;
  G.powerDir = 1;
}

function releaseCast() {
  if (G.state !== 'charging') return;
  const bait = BAITS[G.baitIndex];
  if (G.baitStock[G.baitIndex] <= 0) {
    say(`No ${bait.name} left — press B for the shop.`);
    sfx.deny();
    G.state = 'idle';
    return;
  }
  if (Number.isFinite(G.baitStock[G.baitIndex])) G.baitStock[G.baitIndex]--;
  G.casts++;
  advanceClock(4 + G.power * 3);
  // Power and aim blend: a full-power cast always reaches the channel.
  const reach = 0.25 + G.power * 0.75;
  const targetAim = Math.min(1, G.aim * 0.45 + reach * 0.62);
  const tx = 330 + targetAim * 520;
  G.bobber = {
    x: PIER_X + 46, y: WATER_Y - 150,
    vx: (tx - (PIER_X + 46)) / 0.85, vy: -260,
    landed: false, targetX: tx, zone: zoneOf(targetAim),
  };
  G.state = 'flying';
  sfx.cast();
}

function landBobber() {
  const b = G.bobber;
  b.landed = true;
  b.y = WATER_Y + 4;
  splash(b.x, WATER_Y, 10);
  sfx.plip();
  const bait = BAITS[G.baitIndex];
  G.biteTimer = (2.2 + rng() * 4.5) / bait.biteSpeed;
  G.nibbles = 0;
  G.state = 'waiting';
  say(`Cast into ${ZONE_NAMES[b.zone]}. Watch the bobber…`, 2.6);
}

function beginBite() {
  G.state = 'bite';
  G.biteWindow = RODS[G.rodIndex].hookWindow;
  splash(G.bobber.x, WATER_Y, 16);
  sfx.bite();
}

function hookFish() {
  const bait = BAITS[G.baitIndex];
  const dusk = Math.max(0, skyPhase(G.clock) - 0.65) * 2.4;
  const species = pickSpecies(rng, G.bobber.zone, bait.luck, dusk);
  const kg = rollWeight(rng, species, bait.luck);
  G.fish = {
    species, kg,
    value: Math.max(1, Math.round(kg * species.value)),
    dist: 100, stamina: 55 + species.strength * 65,
    surge: 0, surgeTimer: 1.2 + rng() * 1.6, telegraph: 0,
    x: G.bobber.x, y: WATER_Y + 70 + rng() * 90,
  };
  G.tension = 18;
  G.state = 'reeling';
  splash(G.bobber.x, WATER_Y, 22);
  sfx.hook();
  say('Hooked! Hold SPACE to reel — ease off when the line screams.', 3);
}

function loseFish(reason) {
  G.escaped++;
  G.fish = null;
  G.bobber = null;
  G.tension = 0;
  G.state = 'idle';
  advanceClock(3);
  say(reason, 3.4);
  checkDayEnd();
}

function landFish() {
  const f = G.fish;
  const entry = {
    name: f.species.name, rarity: f.species.rarity, kg: f.kg,
    value: f.value, clock: formatClock(G.clock), sold: false,
    color: f.species.color, belly: f.species.belly,
  };
  G.log.unshift(entry);
  G.lastCatch = entry;
  if (!G.best || entry.value > G.best.value) G.best = entry;
  G.fish = null;
  G.bobber = null;
  G.tension = 0;
  G.state = 'caught';
  advanceClock(5);
  splash(PIER_X + 60, WATER_Y, 26);
  if (entry.rarity >= 2) sfx.rare(); else sfx.caught();
}

function checkDayEnd() {
  if (G.clock >= DAY_END && G.state !== 'dayend') {
    G.state = 'dayend';
    sfx.dayEnd();
  }
}

function sellAll() {
  let total = 0;
  for (const entry of G.log) {
    if (!entry.sold) { entry.sold = true; total += entry.value; }
  }
  if (total > 0) {
    G.coins += total;
    G.earned += total;
    sfx.coin();
    say(`Sold the day's catch so far for ${total} coins.`, 3);
  } else {
    say('Nothing unsold in the log yet.', 2.4);
    sfx.deny();
  }
  return total;
}

export const SHOP_ITEMS = [
  { label: () => `Shrimp bait ×5 — ${BAITS[1].price * 5}c`, buy() { return buyBait(1, 5); } },
  { label: () => `Glow Lure ×3 — ${BAITS[2].price * 3}c`, buy() { return buyBait(2, 3); } },
  { label: () => (G.rodIndex < 2 ? `${RODS[G.rodIndex + 1].name} rod — ${RODS[G.rodIndex + 1].price}c` : 'Best rod owned'), buy: buyRod },
  { label: () => (G.lineIndex < 2 ? `${LINES[G.lineIndex + 1].name} line — ${LINES[G.lineIndex + 1].price}c` : 'Best line owned'), buy: buyLine },
  { label: () => 'Sell all unsold catch', buy() { return sellAll() > 0; } },
];

function spend(amount) {
  if (G.coins < amount) { sfx.deny(); say(`Need ${amount} coins — sell some fish first (S).`, 2.8); return false; }
  G.coins -= amount;
  sfx.buy();
  return true;
}

function buyBait(index, count) {
  if (!spend(BAITS[index].price * count)) return false;
  G.baitStock[index] += count;
  G.baitIndex = index;
  say(`${BAITS[index].name} stocked and tied on.`, 2.6);
  return true;
}

function buyRod() {
  if (G.rodIndex >= 2) { sfx.deny(); return false; }
  if (!spend(RODS[G.rodIndex + 1].price)) return false;
  G.rodIndex++;
  say(`${RODS[G.rodIndex].name} in hand — wider hook window, kinder tension.`, 3);
  return true;
}

function buyLine() {
  if (G.lineIndex >= 2) { sfx.deny(); return false; }
  if (!spend(LINES[G.lineIndex + 1].price)) return false;
  G.lineIndex++;
  say(`${LINES[G.lineIndex].name} spooled — the line forgives more.`, 3);
  return true;
}

function splash(x, y, count) {
  for (let i = 0; i < count; i++) {
    G.splashes.push({
      x: x + (rng() - 0.5) * 26, y,
      vx: (rng() - 0.5) * 90, vy: -(40 + rng() * 130),
      life: 0.45 + rng() * 0.4,
    });
  }
  G.ripples.push({ x, y: y + 3, r: 6, life: 1 });
}

function update(dt) {
  G.time += dt;
  if (G.messageTimer > 0) G.messageTimer -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.2);

  for (const s of G.shadows) {
    s.x += s.dir * s.speed * dt;
    s.phase += dt * 3;
    if (s.x < 320) { s.x = 320; s.dir = 1; }
    if (s.x > 862) { s.x = 862; s.dir = -1; }
  }
  G.ripples = G.ripples.filter((r) => (r.life -= dt * 0.7) > 0 && (r.r += dt * 46) < 90);
  G.splashes = G.splashes.filter((p) => {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt;
    return p.life > 0;
  });

  if (G.state === 'charging') {
    G.power += G.powerDir * dt * 1.15;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  }

  if (G.state === 'flying' && G.bobber) {
    const b = G.bobber;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 620 * dt;
    if (b.y >= WATER_Y + 2 && b.vy > 0) landBobber();
  }

  if (G.state === 'waiting') {
    G.biteTimer -= dt;
    // Curious shadows drift toward the bobber; a nibble telegraphs the bite.
    const near = G.shadows[0];
    if (near && G.bobber) {
      near.x += Math.sign(G.bobber.x - near.x) * Math.min(Math.abs(G.bobber.x - near.x), 55 * dt);
      near.depth += (0.12 - near.depth) * dt * 0.8;
    }
    if (G.biteTimer < 0.9 && G.nibbles === 0) {
      G.nibbles = 1;
      sfx.nibble();
      G.ripples.push({ x: G.bobber.x, y: WATER_Y + 3, r: 4, life: 0.8 });
    }
    if (G.biteTimer <= 0) beginBite();
  }

  if (G.state === 'bite') {
    G.biteWindow -= dt;
    if (G.biteWindow <= 0) {
      sfx.snap();
      loseFish('Too slow — it spat the hook and was gone.');
    }
  }

  if (G.state === 'reeling' && G.fish) {
    const f = G.fish;
    const rod = RODS[G.rodIndex];
    const ceiling = LINES[G.lineIndex].ceiling;
    // Surge cycle: a telegraphed run. Reeling through it spikes tension.
    f.surgeTimer -= dt;
    if (f.telegraph > 0) {
      f.telegraph -= dt;
      if (f.telegraph <= 0) { f.surge = 0.75 + rng() * 0.5; sfx.surge(); }
    } else if (f.surge > 0) {
      f.surge -= dt;
      f.dist = Math.min(112, f.dist + dt * 9 * f.species.strength);
      if (f.surge <= 0) f.surgeTimer = 1.4 + rng() * 2.0;
    } else if (f.surgeTimer <= 0 && f.stamina > 12) {
      f.telegraph = 0.55;
    }

    if (G.reeling) {
      const pull = 15.5 / (0.65 + f.species.strength * 0.55);
      f.dist -= pull * dt * (f.surge > 0 ? 0.25 : 1);
      f.stamina -= dt * (7 + pull * 0.55);
      const strain = (26 + f.species.strength * 30) * (f.surge > 0 ? 2.1 : 1);
      G.tension += (strain / rod.tensionGrace) * dt;
      if (Math.random() < dt * 22) sfx.reel();
    } else {
      G.tension -= 46 * dt;
      f.stamina = Math.min(100, f.stamina + dt * 2.2);
      f.dist = Math.min(112, f.dist + dt * 2.4 * f.species.strength);
    }
    if (f.stamina <= 0) f.dist -= dt * 26; // spent fish comes in fast
    G.tension = Math.max(0, G.tension);
    f.x = PIER_X + 90 + (f.dist / 100) * 560;
    f.y = WATER_Y + 46 + Math.sin(G.time * 2.1) * 16 + f.dist * 0.55;

    if (G.tension >= ceiling) {
      sfx.snap();
      G.shake = 1;
      loseFish('The line snapped! Ease off during a surge next time.');
    } else if (f.dist <= 2) {
      landFish();
    } else if (f.dist >= 112) {
      loseFish('It ran to the channel and threw the hook.');
    }
  }
}

// --- input ---------------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function pressAction() {
  if (G.state === 'title') { resetDay(); G.state = 'idle'; say('Aim with ← →, hold SPACE to charge, release to cast.', 4); return; }
  if (G.state === 'dayend') { G.state = 'title'; return; }
  if (G.state === 'caught') { G.state = 'idle'; checkDayEnd(); return; }
  if (G.state === 'shop') { SHOP_ITEMS[G.shopCursor].buy(); return; }
  if (G.state === 'idle') startCast();
  else if (G.state === 'bite') hookFish();
  else if (G.state === 'reeling') G.reeling = true;
}

function releaseAction() {
  if (G.state === 'charging') releaseCast();
  G.reeling = false;
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); pressAction(); }
  else if (k === 'arrowleft' || k === 'a') G.aim = Math.max(0, G.aim - 0.07);
  else if (k === 'arrowright' || k === 'd') G.aim = Math.min(1, G.aim + 0.07);
  else if (k === 'arrowup' || k === 'w') G.shopCursor = (G.shopCursor + SHOP_ITEMS.length - 1) % SHOP_ITEMS.length;
  else if (k === 'arrowdown' || k === 's') {
    if (G.state === 'shop') G.shopCursor = (G.shopCursor + 1) % SHOP_ITEMS.length;
    else if (G.state === 'idle' || G.state === 'caught') sellAll();
  }
  else if (k === 'b' || k === 'tab') {
    e.preventDefault();
    if (G.state === 'idle' || G.state === 'caught') G.state = 'shop';
    else if (G.state === 'shop') { G.state = 'idle'; checkDayEnd(); }
  }
  else if (k === 'q') { // cycle bait
    for (let i = 1; i <= 3; i++) {
      const next = (G.baitIndex + i) % 3;
      if (G.baitStock[next] > 0) { G.baitIndex = next; say(`${BAITS[next].name} tied on.`, 2); break; }
    }
  }
  else if (k === 'm') setMuted(!isMuted());
  else if (k === 'r' && (G.state === 'dayend' || G.state === 'title')) { resetDay(); G.state = 'idle'; }
});

window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') releaseAction();
});

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  if (G.state === 'idle' || G.state === 'charging') {
    G.aim = Math.min(1, Math.max(0, (x - 330) / 520));
  }
});
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  if (G.state === 'shop' && x > 890) {
    const row = Math.floor((y - 300) / 44);
    if (row >= 0 && row < SHOP_ITEMS.length) { G.shopCursor = row; SHOP_ITEMS[row].buy(); return; }
  }
  pressAction();
});
window.addEventListener('pointerup', releaseAction);

// --- screenshot presets (deterministic, real game state) -----------------

function seedLog(entries) {
  G.log = entries;
  G.best = entries.reduce((a, b) => (b.value > (a?.value ?? 0) ? b : a), null);
}

function applyShot(name) {
  resetDay();
  if (name === 'title') { G.state = 'title'; return; }
  if (name === 'reel') {
    G.clock = 16 * 60 + 40;
    G.coins = 118; G.earned = 176; G.casts = 11;
    G.baitIndex = 1; G.baitStock = [Infinity, 3, 0]; G.rodIndex = 1;
    seedLog([
      { name: 'Harbour Bass', rarity: 0, kg: 1.9, value: 38, clock: '15:52', sold: true, color: '#5d8a72', belly: '#dfe8d8' },
      { name: 'Red Mullet', rarity: 1, kg: 1.2, value: 41, clock: '14:20', sold: true, color: '#c45b4a', belly: '#f2d8c8' },
      { name: 'Mackerel', rarity: 0, kg: 0.9, value: 16, clock: '11:05', sold: true, color: '#4a7fa5', belly: '#dcebf2' },
      { name: 'Pier Perch', rarity: 0, kg: 0.8, value: 11, clock: '08:31', sold: false, color: '#7fae5a', belly: '#e6e3b8' },
    ]);
    G.state = 'reeling';
    G.bobber = { x: 720, y: WATER_Y + 4, landed: true, zone: 2 };
    G.fish = {
      species: { name: 'Old Kingfish', rarity: 2, strength: 1.35, color: '#7a4a8c', belly: '#e8d8f2' },
      kg: 6.4, value: 544, dist: 58, stamina: 44, surge: 0.6, surgeTimer: 2, telegraph: 0,
      x: 640, y: WATER_Y + 120,
    };
    G.tension = 71;
    G.reeling = true;
    say('It is running — ease off, then wind when it turns!', 9);
    splash(640, WATER_Y, 18);
    return;
  }
  if (name === 'shop') {
    G.clock = 13 * 60 + 15;
    G.coins = 86; G.earned = 132; G.casts = 8;
    seedLog([
      { name: 'Moon Halibut', rarity: 1, kg: 4.1, value: 180, clock: '12:40', sold: false, color: '#8a7f63', belly: '#f4ecd8' },
      { name: 'Deep Cod', rarity: 0, kg: 2.8, value: 73, clock: '10:18', sold: false, color: '#6b7c8c', belly: '#e3e8ec' },
      { name: 'Sand Goby', rarity: 1, kg: 0.5, value: 11, clock: '09:02', sold: true, color: '#c2a15c', belly: '#f0e2c0' },
    ]);
    G.state = 'shop';
    G.shopCursor = 1;
    say('The shopkeep weighs your halibut twice, just to be sure.', 9);
    return;
  }
  if (name === 'dayend') {
    G.clock = DAY_END;
    G.coins = 342; G.earned = 386; G.casts = 17; G.escaped = 3;
    G.rodIndex = 1; G.lineIndex = 1; G.baitIndex = 2; G.baitStock = [Infinity, 0, 1];
    seedLog([
      { name: 'Golden Koi', rarity: 3, kg: 1.7, value: 374, clock: '18:21', sold: true, color: '#e8a81c', belly: '#fff0c0' },
      { name: 'Lantern Eel', rarity: 2, kg: 1.3, value: 91, clock: '17:44', sold: true, color: '#3d4a7a', belly: '#ffd97a' },
      { name: 'Harbour Bass', rarity: 0, kg: 2.2, value: 44, clock: '15:10', sold: true, color: '#5d8a72', belly: '#dfe8d8' },
      { name: 'Mackerel', rarity: 0, kg: 1.0, value: 18, clock: '12:36', sold: true, color: '#4a7fa5', belly: '#dcebf2' },
    ]);
    G.state = 'dayend';
    return;
  }
  G.state = 'idle';
}

if (shot) applyShot(shot);
else spawnShadows();

window.__game = G;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else { G.time += dt; G.ripples = G.ripples.filter((r) => (r.life -= dt * 0.5) > 0 && (r.r += dt * 30) < 90); }
  draw(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
