// render.js — draws Lantern Pier: a side-on harbour that slides from dawn
// to lantern-lit dusk, the angler and line, fish shadows under the surface,
// and the sidebar log/shop that shows what the day was worth. Pure canvas,
// no images; every shape is drawn from the state main.js hands over.

import { BAITS, LINES, QUOTA, RARITY_COLORS, RARITY_NAMES, RODS, formatClock, skyPhase } from './world.js';
import { H, PIER_X, SHOP_ITEMS, W, WATER_Y } from './main.js';

const SCENE_W = 880;

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const [r1, g1, b1] = p(c1);
  const [r2, g2, b2] = p(c2);
  return `rgb(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))})`;
}

function skyColors(phase) {
  // dawn -> noon -> dusk keyframes
  if (phase < 0.5) {
    const t = phase * 2;
    return [mix('#f7c98b', '#a8d8f0', t), mix('#f2e3c8', '#e8f4fa', t), mix('#7fb2c9', '#3f8fb8', t)];
  }
  const t = (phase - 0.5) * 2;
  return [mix('#a8d8f0', '#3a3a6e', t), mix('#e8f4fa', '#e88a5a', t), mix('#3f8fb8', '#1d3a5f', t)];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFishShape(ctx, x, y, size, color, belly, dir = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(dir * size, size);
  // tail
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-44, -15);
  ctx.lineTo(-40, 0);
  ctx.lineTo(-44, 15);
  ctx.closePath();
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // belly
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(2, 6, 28, 9, 0, 0, Math.PI);
  ctx.fill();
  // dorsal fin
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-8, -13);
  ctx.lineTo(6, -24);
  ctx.lineTo(14, -12);
  ctx.closePath();
  ctx.fill();
  // gill + eye
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(16, 0, 10, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#10202e';
  ctx.beginPath();
  ctx.arc(24, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScene(ctx, G) {
  const phase = skyPhase(G.clock);
  const [skyTop, skyLow, sea] = skyColors(phase);
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, skyTop);
  grad.addColorStop(1, skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCENE_W, WATER_Y);

  // sun arcs across; at dusk it sets into the channel
  const sunX = lerp(120, 760, phase);
  const sunY = WATER_Y - 40 - Math.sin(phase * Math.PI) * 210;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  sunGlow.addColorStop(0, phase > 0.8 ? 'rgba(255,150,80,0.85)' : 'rgba(255,240,190,0.9)');
  sunGlow.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 95, sunY - 95, 190, 190);
  ctx.fillStyle = phase > 0.8 ? '#ff9a50' : '#fff3c4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();

  // distant headland + lighthouse
  ctx.fillStyle = mix('#5a7a8c', '#2a2a4e', phase);
  ctx.beginPath();
  ctx.moveTo(560, WATER_Y);
  ctx.quadraticCurveTo(680, WATER_Y - 95, 800, WATER_Y - 60);
  ctx.quadraticCurveTo(850, WATER_Y - 45, SCENE_W, WATER_Y - 30);
  ctx.lineTo(SCENE_W, WATER_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.fillRect(742, WATER_Y - 118, 16, 52);
  ctx.fillStyle = '#c4503c';
  ctx.fillRect(742, WATER_Y - 104, 16, 10);
  ctx.fillRect(740, WATER_Y - 126, 20, 9);
  if (phase > 0.72) {
    const beam = ctx.createLinearGradient(750, WATER_Y - 122, 430, WATER_Y - 60);
    beam.addColorStop(0, 'rgba(255,240,180,0.5)');
    beam.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(750, WATER_Y - 124);
    ctx.lineTo(430, WATER_Y - 84);
    ctx.lineTo(430, WATER_Y - 30);
    ctx.closePath();
    ctx.fill();
  }

  // clouds drifting with the animation clock
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 230 + G.time * (4 + i)) % 1020) - 80;
    const cy = 52 + (i % 3) * 44;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 5, 38, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36, cy + 6, 34, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // water body with depth gradient
  const seaGrad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  seaGrad.addColorStop(0, sea);
  seaGrad.addColorStop(1, mix(sea.startsWith('#') ? sea : '#2a6a8c', '#0a2438', 0.75));
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, WATER_Y, SCENE_W, H - WATER_Y);

  // zone tint + labels: shallows, mid-water, deep channel
  const zones = [[300, 476, 'SHALLOWS'], [476, 664, 'MID-WATER'], [664, SCENE_W, 'DEEP CHANNEL']];
  zones.forEach(([x0, x1, label], i) => {
    ctx.fillStyle = `rgba(6,30,50,${i * 0.13})`;
    ctx.fillRect(x0, WATER_Y, x1 - x0, H - WATER_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, (x0 + x1) / 2, H - 16);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.moveTo(x0, WATER_Y + 8);
      ctx.lineTo(x0, H - 30);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });

  // seabed
  ctx.fillStyle = 'rgba(20,40,40,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.quadraticCurveTo(300, H - 46, 560, H - 26);
  ctx.quadraticCurveTo(760, H - 12, SCENE_W, H - 34);
  ctx.lineTo(SCENE_W, H);
  ctx.closePath();
  ctx.fill();
  // seaweed
  ctx.strokeStyle = 'rgba(70,160,110,0.7)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const x = 330 + i * 40 + Math.sin(i * 7.3) * 9;
    const sway = Math.sin(G.time * 1.4 + i) * 7;
    ctx.beginPath();
    ctx.moveTo(x, H - 24);
    ctx.quadraticCurveTo(x + sway, H - 58, x + sway * 1.6, H - 86 - (i % 4) * 12);
    ctx.stroke();
  }

  // ambient fish shadows
  for (const s of G.shadows) {
    const y = WATER_Y + 40 + s.depth * 250 + Math.sin(s.phase) * 6;
    drawFishShape(ctx, s.x, y, s.size * 0.75, '#0d2c40', '#0d2c40', s.dir, 0.4);
  }

  // surface sparkle + waves
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const x = 310 + ((i * 97 + G.time * 26) % 560);
    const y = WATER_Y + 6 + (i % 4) * 13;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 14, y - 4, x + 28, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, WATER_Y - 2, SCENE_W, 3);

  // ripples + splashes
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * r.life})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235,248,255,0.9)';
  for (const p of G.splashes) ctx.fillRect(p.x, p.y, 3, 3);

  drawPier(ctx, G, phase);
  drawLineAndFish(ctx, G);
}

function drawPier(ctx, G, phase) {
  // posts + deck
  ctx.fillStyle = '#5a4230';
  for (const x of [36, 130, 224, 300]) ctx.fillRect(x, WATER_Y - 66, 14, 190);
  ctx.fillStyle = '#7a5a3e';
  ctx.fillRect(0, WATER_Y - 78, 330, 14);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let x = 22; x < 330; x += 30) {
    ctx.beginPath(); ctx.moveTo(x, WATER_Y - 78); ctx.lineTo(x, WATER_Y - 64); ctx.stroke();
  }
  // crates, barrel, bucket of the day's catch
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(52, WATER_Y - 116, 40, 38);
  ctx.strokeStyle = '#5f4630';
  ctx.strokeRect(52, WATER_Y - 116, 40, 38);
  ctx.beginPath();
  ctx.moveTo(52, WATER_Y - 116); ctx.lineTo(92, WATER_Y - 78);
  ctx.moveTo(92, WATER_Y - 116); ctx.lineTo(52, WATER_Y - 78);
  ctx.stroke();
  ctx.fillStyle = '#6e5138';
  ctx.beginPath();
  ctx.ellipse(128, WATER_Y - 96, 17, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9aa8b2';
  ctx.beginPath();
  ctx.moveTo(196, WATER_Y - 78);
  ctx.lineTo(200, WATER_Y - 106);
  ctx.lineTo(228, WATER_Y - 106);
  ctx.lineTo(232, WATER_Y - 78);
  ctx.closePath();
  ctx.fill();
  if (G.log.length) drawFishShape(ctx, 214, WATER_Y - 108, 0.42, G.log[0].color, G.log[0].belly, 1);

  // lantern posts — lit as dusk falls
  for (const x of [88, 286]) {
    ctx.fillStyle = '#4a3626';
    ctx.fillRect(x, WATER_Y - 196, 6, 118);
    ctx.fillRect(x - 4, WATER_Y - 202, 26, 6);
    const lit = phase > 0.55;
    if (lit) {
      const glow = ctx.createRadialGradient(x + 17, WATER_Y - 184, 2, x + 17, WATER_Y - 184, 58);
      glow.addColorStop(0, 'rgba(255,190,90,0.75)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 45, WATER_Y - 246, 124, 124);
    }
    ctx.fillStyle = lit ? '#ffcf7a' : '#cfd8dc';
    roundRect(ctx, x + 8, WATER_Y - 196, 18, 24, 4);
    ctx.fill();
    ctx.strokeStyle = '#4a3626';
    ctx.stroke();
  }

  // the angler
  const ax = PIER_X;
  const ay = WATER_Y - 78;
  const lean = G.state === 'reeling' ? -7 : G.state === 'charging' ? 5 : 0;
  ctx.strokeStyle = '#2e3a4a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax - 13, ay); ctx.stroke(); // legs
  ctx.beginPath(); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax + 15, ay); ctx.stroke();
  ctx.strokeStyle = '#c4503c'; // coat
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax + lean, ay - 104); ctx.stroke();
  ctx.fillStyle = '#f0c8a0'; // head
  ctx.beginPath(); ctx.arc(ax + lean + 2, ay - 120, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b13c'; // sou'wester hat
  ctx.beginPath(); ctx.ellipse(ax + lean + 2, ay - 128, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ax + lean + 2, ay - 128, 12, Math.PI, 0); ctx.fill();
  // arm to the rod grip
  const gripX = ax + lean + 30;
  const gripY = ay - 92;
  ctx.strokeStyle = '#c4503c';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(ax + lean, ay - 98); ctx.lineTo(gripX, gripY); ctx.stroke();

  // rod: bends with tension and charging power
  const bend = G.state === 'reeling' ? G.tension * 0.55 : G.state === 'charging' ? -G.power * 34 : 6;
  const tipX = gripX + 118;
  const tipY = gripY - 96 + bend * 0.7;
  ctx.strokeStyle = '#3a2c1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gripX - 14, gripY + 10);
  ctx.quadraticCurveTo(gripX + 62, gripY - 62 + bend * 0.3, tipX, tipY);
  ctx.stroke();
  G._rodTip = { x: tipX, y: tipY };
}

function drawLineAndFish(ctx, G) {
  const tip = G._rodTip || { x: PIER_X + 140, y: WATER_Y - 260 };
  const ceiling = LINES[G.lineIndex].ceiling;
  const strain = Math.min(1, G.tension / ceiling);
  const lineColor = G.state === 'reeling'
    ? (strain > 0.78 ? '#ff5040' : strain > 0.5 ? '#ffb13c' : '#e8f2f8')
    : 'rgba(240,248,252,0.85)';

  // aim marker
  if (G.state === 'idle' || G.state === 'charging') {
    const aimX = 330 + G.aim * 520;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.ellipse(aimX, WATER_Y + 8, 30 + Math.sin(G.time * 4) * 4, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('cast here', aimX, WATER_Y - 14);
  }

  let end = null;
  if (G.state === 'reeling' && G.fish) end = { x: G.fish.x - 30, y: G.fish.y - 6 };
  else if (G.bobber) end = { x: G.bobber.x, y: G.bobber.y };

  if (end && G.state !== 'idle') {
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = G.state === 'reeling' ? 2.4 : 1.6;
    const sag = G.state === 'reeling' ? 6 : 46;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + sag, end.x, end.y);
    ctx.stroke();
  }

  // bobber
  if (G.bobber && G.state !== 'reeling') {
    const b = G.bobber;
    const bob = b.landed ? Math.sin(G.time * 3.2) * 3 : 0;
    const dip = G.state === 'bite' ? 9 : 0;
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.arc(b.x, b.y + bob + dip, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath(); ctx.arc(b.x, b.y + bob + dip, 8, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#33424e';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(b.x, b.y + bob + dip - 8); ctx.lineTo(b.x, b.y + bob + dip - 17); ctx.stroke();
  }

  if (G.state === 'bite') {
    const b = G.bobber;
    ctx.fillStyle = '#ffd24a';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#7a3c00';
    ctx.lineWidth = 6;
    const bounce = Math.abs(Math.sin(G.time * 10)) * 10;
    ctx.strokeText('!', b.x, WATER_Y - 44 - bounce);
    ctx.fillText('!', b.x, WATER_Y - 44 - bounce);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SPACE — hook it!', b.x, WATER_Y - 18 - bounce);
  }

  // hooked fish, thrashing toward the pier
  if (G.state === 'reeling' && G.fish) {
    const f = G.fish;
    const thrash = Math.sin(G.time * 13) * (f.surge > 0 ? 0.34 : 0.14);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(thrash - 0.12);
    ctx.translate(-f.x, -f.y);
    drawFishShape(ctx, f.x, f.y, 0.9 + Math.min(1.1, f.kg * 0.16), f.species.color, f.species.belly, -1);
    ctx.restore();
    if (f.telegraph > 0) {
      ctx.fillStyle = '#ffd24a';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ it is about to run — ease off!', f.x, f.y - 58);
    } else if (f.surge > 0) {
      ctx.fillStyle = '#ff7a5c';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SURGE!', f.x, f.y - 58);
    }
    drawTensionBar(ctx, G);
  }

  if (G.state === 'charging') {
    const x = 330, y = 56, w = 440;
    ctx.fillStyle = 'rgba(8,24,38,0.72)';
    roundRect(ctx, x - 14, y - 34, w + 28, 74, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CAST POWER — release to throw', x, y - 12);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7fd48a');
    grad.addColorStop(0.65, '#ffd24a');
    grad.addColorStop(1, '#ff7a5c');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, y, w, 20, 10); ctx.fill();
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, Math.max(12, w * G.power), 20, 10); ctx.fill();
  }
}

function drawTensionBar(ctx, G) {
  const x = 150, y = 44, w = 580, h = 26;
  const ceiling = LINES[G.lineIndex].ceiling;
  const frac = Math.min(1, G.tension / ceiling);
  ctx.fillStyle = 'rgba(8,24,38,0.78)';
  roundRect(ctx, x - 16, y - 38, w + 32, 104, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LINE TENSION', x, y - 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = frac > 0.78 ? '#ff7a5c' : '#cfe4f0';
  ctx.fillText(frac > 0.78 ? 'IT WILL SNAP — RELEASE!' : G.reeling ? 'reeling…' : 'hold SPACE to reel', x + w, y - 14);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd48a');
  grad.addColorStop(0.55, '#ffd24a');
  grad.addColorStop(0.82, '#ff9a3c');
  grad.addColorStop(1, '#ff5040');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(14, w * frac), h, 12); ctx.fill();
  // distance-to-pier strip under the tension bar
  const f = G.fish;
  ctx.fillStyle = '#cfe4f0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('pier', x, y + h + 24);
  ctx.textAlign = 'right';
  ctx.fillText('deep channel', x + w, y + h + 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.moveTo(x + 34, y + h + 20); ctx.lineTo(x + w - 96, y + h + 20); ctx.stroke();
  const fx = x + 34 + (f.dist / 112) * (w - 130);
  drawFishShape(ctx, fx, y + h + 20, 0.34, f.species.color, f.species.belly, -1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.max(0, Math.round(f.dist))} m`, fx, y + h + 40);
}

function drawSidebar(ctx, G) {
  ctx.fillStyle = '#10222f';
  ctx.fillRect(SCENE_W, 0, W - SCENE_W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.moveTo(SCENE_W + 0.5, 0); ctx.lineTo(SCENE_W + 0.5, H); ctx.stroke();
  const x = SCENE_W + 24;
  const w = W - SCENE_W - 48;

  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 27px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏮 Lantern Pier', x, 42);
  ctx.fillStyle = '#9fc2d4';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('One day, one pier, one quota.', x, 64);

  // clock + quota
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(formatClock(G.clock), x, 104);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc2d4';
  ctx.fillText('market closes 19:00', x + 104, 104);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`Quota: ${G.earned} / ${QUOTA} coins sold`, x, 134);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, x, 144, w, 14, 7); ctx.fill();
  ctx.fillStyle = G.earned >= QUOTA ? '#7fd48a' : '#ffd24a';
  roundRect(ctx, x, 144, Math.max(10, w * Math.min(1, G.earned / QUOTA)), 14, 7); ctx.fill();

  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`🪙 ${G.coins} coins`, x, 186);
  ctx.fillStyle = '#cfe4f0';
  const bait = BAITS[G.baitIndex];
  const stock = Number.isFinite(G.baitStock[G.baitIndex]) ? ` ×${G.baitStock[G.baitIndex]}` : '';
  ctx.fillText(`Bait: ${bait.name}${stock}  (Q to swap)`, x, 210);
  ctx.fillText(`Rod: ${RODS[G.rodIndex].name} · Line: ${LINES[G.lineIndex].name}`, x, 234);

  if (G.state === 'shop') drawShop(ctx, G, x, w);
  else drawLog(ctx, G, x, w);

  // message + controls
  if (G.message && G.messageTimer > 0) {
    ctx.fillStyle = 'rgba(255,217,122,0.14)';
    roundRect(ctx, x - 8, H - 118, w + 16, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '14px system-ui, sans-serif';
    wrapText(ctx, G.message, x, H - 94, w, 18);
  }
  ctx.fillStyle = '#7fa3b8';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText('←→ aim · hold SPACE cast/reel · B shop · S sell · M mute', x, H - 24);
}

function drawLog(ctx, G, x, w) {
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const unsold = G.log.filter((e) => !e.sold).reduce((s, e) => s + e.value, 0);
  ctx.fillText(`Catch log (${G.log.length})`, x, 272);
  ctx.textAlign = 'right';
  ctx.fillStyle = unsold ? '#ffd24a' : '#7fa3b8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(unsold ? `unsold ${unsold}c — S to sell` : 'all sold', x + w, 272);
  ctx.textAlign = 'left';

  if (!G.log.length) {
    ctx.fillStyle = '#7fa3b8';
    ctx.font = '14px system-ui, sans-serif';
    wrapText(ctx, 'Nothing yet. The shallows are kind to beginners; the deep channel pays for courage.', x, 304, w, 20);
    return;
  }
  G.log.slice(0, 7).forEach((entry, i) => {
    const y = 292 + i * 46;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, x - 8, y - 20, w + 16, 42, 9);
    ctx.fill();
    drawFishShape(ctx, x + 26, y + 1, 0.52, entry.color, entry.belly, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(entry.name, x + 62, y - 2);
    ctx.fillStyle = RARITY_COLORS[entry.rarity];
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${RARITY_NAMES[entry.rarity]} · ${entry.kg.toFixed(2)} kg · ${entry.clock}`, x + 62, y + 15);
    ctx.textAlign = 'right';
    ctx.fillStyle = entry.sold ? '#7fa3b8' : '#ffd24a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(entry.sold ? `${entry.value}c ✓` : `${entry.value}c`, x + w, y + 4);
    ctx.textAlign = 'left';
  });
}

function drawShop(ctx, G, x, w) {
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🛒 Pier shop', x, 272);
  ctx.fillStyle = '#7fa3b8';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText('↑↓ choose · SPACE buy · B back to fishing', x, 292);
  SHOP_ITEMS.forEach((item, i) => {
    const y = 300 + i * 44;
    const selected = i === G.shopCursor;
    ctx.fillStyle = selected ? 'rgba(255,210,74,0.22)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x - 8, y, w + 16, 38, 9);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffd24a'; ctx.stroke(); }
    ctx.fillStyle = selected ? '#ffe9a8' : '#e8f2f8';
    ctx.font = `${selected ? 'bold ' : ''}15px system-ui, sans-serif`;
    ctx.fillText(`${selected ? '▶ ' : '  '}${item.label()}`, x + 4, y + 25);
  });
  ctx.fillStyle = '#9fc2d4';
  ctx.font = '13px system-ui, sans-serif';
  wrapText(ctx, 'Shrimp bites sooner. A glow lure calls rare fish. A better rod widens the hook window; stronger line forgives a surge.', x, 542, w, 18);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,18,28,0.55)';
  ctx.fillRect(0, 0, SCENE_W, H);
  const x = (SCENE_W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = 'rgba(13,32,46,0.96)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

function drawOverlays(ctx, G) {
  ctx.textAlign = 'center';
  if (G.state === 'title') {
    const { x, y } = overlayPanel(ctx, 600, 430);
    ctx.fillStyle = '#ffd97a';
    ctx.font = '900 52px Georgia, serif';
    ctx.fillText('🏮 Lantern Pier', SCENE_W / 2, y + 78);
    ctx.fillStyle = '#e8f2f8';
    ctx.font = '17px system-ui, sans-serif';
    const lines = [
      'One day on the harbour pier, 06:00 to lantern-light.',
      'Cast to the shallows for sure things, or risk the deep',
      'channel where the Old Kingfish and the Golden Koi wait.',
      '',
      '← → aim · hold SPACE to charge, release to cast',
      'SPACE the instant the bobber dives to hook',
      'Hold SPACE to reel — release when the line screams',
      'B shop · S sell · Q swap bait · M mute',
      '',
      `Sell ${QUOTA} coins of fish before 19:00 to make quota.`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, SCENE_W / 2, y + 126 + i * 27));
    ctx.fillStyle = '#7fd48a';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('Press ENTER to start the day', SCENE_W / 2, y + 126 + lines.length * 27 + 14);
    void x;
  }

  if (G.state === 'caught' && G.lastCatch) {
    const c = G.lastCatch;
    const { y } = overlayPanel(ctx, 520, 330);
    ctx.fillStyle = RARITY_COLORS[c.rarity];
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(RARITY_NAMES[c.rarity].toUpperCase() + ' CATCH', SCENE_W / 2, y + 48);
    drawFishShape(ctx, SCENE_W / 2, y + 118, 1.7, c.color, c.belly, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px Georgia, serif';
    ctx.fillText(c.name, SCENE_W / 2, y + 196);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#cfe4f0';
    ctx.fillText(`${c.kg.toFixed(2)} kg · worth ${c.value} coins at market`, SCENE_W / 2, y + 230);
    ctx.fillStyle = '#7fd48a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('ENTER — back to the pier   ·   S — sell everything', SCENE_W / 2, y + 282);
  }

  if (G.state === 'dayend') {
    const { y } = overlayPanel(ctx, 560, 420);
    const made = G.earned >= QUOTA;
    ctx.fillStyle = '#ffd97a';
    ctx.font = '900 42px Georgia, serif';
    ctx.fillText('🏮 Lanterns lit', SCENE_W / 2, y + 66);
    ctx.fillStyle = made ? '#7fd48a' : '#ffb13c';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(made ? 'Quota made — the harbourmaster nods, impressed.' : 'Short of quota — the pier keeps its secrets another day.', SCENE_W / 2, y + 106);
    ctx.fillStyle = '#e8f2f8';
    ctx.font = '18px system-ui, sans-serif';
    const rows = [
      `Sold today: ${G.earned} coins (quota ${QUOTA})`,
      `Coins in pocket: ${G.coins}`,
      `Fish landed: ${G.log.length} · casts: ${G.casts} · escaped: ${G.escaped}`,
      G.best ? `Best catch: ${G.best.name}, ${G.best.kg.toFixed(2)} kg (${G.best.value}c)` : 'Best catch: the one that got away',
      `Tackle: ${RODS[G.rodIndex].name} · ${LINES[G.lineIndex].name}`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, SCENE_W / 2, y + 152 + i * 34));
    if (G.best) drawFishShape(ctx, SCENE_W / 2, y + 152 + rows.length * 34 + 22, 1.15, G.best.color, G.best.belly, 1);
    ctx.fillStyle = '#7fd48a';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('ENTER — a new dawn, a new day', SCENE_W / 2, y + 386);
  }
  ctx.textAlign = 'left';
}

export function draw(ctx, G) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake * 10, (Math.random() - 0.5) * G.shake * 8);
  }
  drawScene(ctx, G);
  ctx.restore();
  drawSidebar(ctx, G);
  drawOverlays(ctx, G);
}
