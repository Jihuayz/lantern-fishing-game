// world.js — Lantern Pier's data: the fish that live under the pier, the
// bait and tackle the shop sells, and the seeded random generator that makes
// every day (and every screenshot preset) reproducible.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// zone: 0 shallows by the posts, 1 mid-water, 2 the deep channel.
// strength: how hard it fights on the line. value: coins per kilogram.
export const SPECIES = [
  { name: 'Minnow',      zone: 0, rarity: 0, kg: [0.05, 0.3],  value: 6,   strength: 0.25, color: '#b8c9d4', belly: '#e8f0f4' },
  { name: 'Pier Perch',  zone: 0, rarity: 0, kg: [0.3, 1.1],   value: 14,  strength: 0.45, color: '#7fae5a', belly: '#e6e3b8' },
  { name: 'Sand Goby',   zone: 0, rarity: 1, kg: [0.2, 0.7],   value: 22,  strength: 0.4,  color: '#c2a15c', belly: '#f0e2c0' },
  { name: 'Harbour Bass',zone: 1, rarity: 0, kg: [0.8, 2.6],   value: 20,  strength: 0.7,  color: '#5d8a72', belly: '#dfe8d8' },
  { name: 'Mackerel',    zone: 1, rarity: 0, kg: [0.4, 1.2],   value: 18,  strength: 0.65, color: '#4a7fa5', belly: '#dcebf2' },
  { name: 'Red Mullet',  zone: 1, rarity: 1, kg: [0.5, 1.5],   value: 34,  strength: 0.6,  color: '#c45b4a', belly: '#f2d8c8' },
  { name: 'Lantern Eel', zone: 1, rarity: 2, kg: [0.6, 1.8],   value: 70,  strength: 0.9,  color: '#3d4a7a', belly: '#ffd97a' },
  { name: 'Deep Cod',    zone: 2, rarity: 0, kg: [1.5, 4.5],   value: 26,  strength: 0.95, color: '#6b7c8c', belly: '#e3e8ec' },
  { name: 'Moon Halibut',zone: 2, rarity: 1, kg: [2.0, 6.0],   value: 44,  strength: 1.1,  color: '#8a7f63', belly: '#f4ecd8' },
  { name: 'Old Kingfish',zone: 2, rarity: 2, kg: [3.5, 9.0],   value: 85,  strength: 1.35, color: '#7a4a8c', belly: '#e8d8f2' },
  { name: 'Golden Koi',  zone: 2, rarity: 3, kg: [1.0, 3.0],   value: 220, strength: 1.0,  color: '#e8a81c', belly: '#fff0c0' },
];

export const RARITY_NAMES = ['common', 'uncommon', 'rare', 'legendary'];
export const RARITY_COLORS = ['#c8d4dc', '#8fd48a', '#7ab8e8', '#ffd24a'];

// Bait shifts the odds: better bait draws bigger, rarer fish and bites sooner.
export const BAITS = [
  { id: 'worm',   name: 'Worm',       price: 0,  luck: 0.0, biteSpeed: 1.0, blurb: 'free, honest, slow' },
  { id: 'shrimp', name: 'Shrimp',     price: 8,  luck: 0.5, biteSpeed: 1.35, blurb: 'bites sooner, better fish' },
  { id: 'glow',   name: 'Glow Lure',  price: 20, luck: 1.1, biteSpeed: 1.15, blurb: 'rare fish cannot resist' },
];

// Rod tiers widen the hook window and forgive tension; line tiers raise the
// tension ceiling before the snap. One purchase each, kept all day.
export const RODS = [
  { name: 'Bamboo Rod',  price: 0,   hookWindow: 0.55, tensionGrace: 1.0 },
  { name: 'Fibreglass',  price: 60,  hookWindow: 0.75, tensionGrace: 1.25 },
  { name: 'Carbon Pro',  price: 160, hookWindow: 0.95, tensionGrace: 1.55 },
];

export const LINES = [
  { name: 'Twine',       price: 0,   ceiling: 100 },
  { name: 'Braided',     price: 50,  ceiling: 125 },
  { name: 'Harbour Wire',price: 140, ceiling: 155 },
];

export const ZONE_NAMES = ['the shallows', 'mid-water', 'the deep channel'];
export const DAY_START = 6 * 60;    // 06:00, in minutes
export const DAY_END = 19 * 60;     // 19:00 — lanterns lit, market closes
export const QUOTA = 300;           // coins the harbourmaster wants by dusk

export function pickSpecies(rng, zone, luck, duskFactor) {
  // Weighted draw: same-zone fish dominate, neighbours stray in, rarity is
  // rare until bait and dusk tilt the table.
  let total = 0;
  const weights = SPECIES.map((sp) => {
    const zoneFit = sp.zone === zone ? 1 : Math.abs(sp.zone - zone) === 1 ? 0.22 : 0.04;
    const rarityBase = [10, 4.2, 1.5, 0.35][sp.rarity];
    const tilt = Math.pow(1 + luck, sp.rarity) * (1 + duskFactor * sp.rarity * 0.6);
    const w = zoneFit * rarityBase * tilt;
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollWeight(rng, species, luck) {
  const [lo, hi] = species.kg;
  // Skew toward the small end; good bait skews back.
  const t = Math.pow(rng(), 1.35 - Math.min(0.5, luck * 0.3));
  return lo + (hi - lo) * t;
}

export function formatClock(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function skyPhase(minutes) {
  // 0 = dawn, 0.5 = noon, 1 = dusk; drives palette and the rare-fish tilt.
  return Math.min(1, Math.max(0, (minutes - DAY_START) / (DAY_END - DAY_START)));
}
