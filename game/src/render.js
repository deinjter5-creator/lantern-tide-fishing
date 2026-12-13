// All drawing: the night bay in cross-section. Sky and moon above, the whole
// water column below, fish drawn from their species' shape and pattern, the
// angler and lantern on the pier, and an interface that stays out of the water
// — a slim top bar, a prompt line, and panels only when asked for.
import { ANGLER, BAITS, BANDS, FIELD, FONT, FONT_UI, GEAR, NIGHT, PALETTE, SPECIES, SPOTS } from './config.js';
import { MODE, depthToY } from './world.js';

const W = FIELD.width, H = FIELD.height, SURF = FIELD.surfaceY;

// Fixed scenery, generated once so frames are stable.
const STARS = Array.from({ length: 150 }, (_, i) => ({
  x: (i * 173.3) % W, y: (i * 97.7) % 200, r: 0.6 + (i % 3) * 0.5, tw: i * 1.7,
}));
const PLANKTON = Array.from({ length: 90 }, (_, i) => ({
  x: 340 + (i * 61.7) % 920, y: SURF + 20 + (i * 43.9) % 430, r: 0.8 + (i % 4) * 0.5, ph: i * 2.3,
}));
const ROCKS = Array.from({ length: 16 }, (_, i) => ({
  x: 330 + i * 60 + (i % 3) * 14, w: 46 + (i % 4) * 22, h: 14 + (i % 5) * 7,
}));

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function text(ctx, str, x, y, { size = 16, color = PALETTE.text, font = FONT_UI, align = 'left', weight = '' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Clickable rectangles for the current state; draw() and main share these. */
export function hitButtons(state) {
  const buttons = [];
  if (state.panel === 'shop') {
    BAITS.forEach((bait, i) => {
      if (!state.ownedBaits[bait.id]) {
        buttons.push({ id: `buy-bait-${bait.id}`, x: 846, y: 196 + i * 52, w: 118, h: 36 });
      } else if (state.bait !== bait.id) {
        buttons.push({ id: `use-bait-${bait.id}`, x: 846, y: 196 + i * 52, w: 118, h: 36 });
      }
    });
    GEAR.forEach((track, i) => {
      if (track.levels[state.gear[track.id] + 1]) {
        buttons.push({ id: `buy-gear-${track.id}`, x: 846, y: 428 + i * 52, w: 118, h: 36 });
      }
    });
    buttons.push({ id: 'close', x: 932, y: 118, w: 36, h: 36 });
  } else if (state.panel === 'log') {
    buttons.push({ id: 'close', x: 1032, y: 92, w: 36, h: 36 });
  } else if (state.mode !== MODE.TITLE) {
    buttons.push({ id: 'log', x: 1058, y: 14, w: 62, h: 34 });
    buttons.push({ id: 'shop', x: 1128, y: 14, w: 62, h: 34 });
    buttons.push({ id: 'pause', x: 1198, y: 14, w: 34, h: 34 });
    SPOTS.forEach((spot, i) => buttons.push({ id: `spot-${spot.id}`, x: 16 + i * 118, y: H - 48, w: 110, h: 34 }));
    buttons.push({ id: 'bait-next', x: 380, y: H - 48, w: 170, h: 34 });
  }
  return buttons;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  const ripples = [];

  function burst(x, y, n, color, speed = 130, gravity = 300, life = 0.7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.55,
        life: life * (0.5 + Math.random() * 0.8), age: 0, color, gravity,
        r: 1.4 + Math.random() * 2.4,
      });
    }
  }

  function onEvent(event) {
    if (event.type === 'splash' || event.type === 'bite' || event.type === 'scare') {
      burst(event.x, SURF, event.type === 'bite' ? 42 : 24, '#cfeeff', 170);
      ripples.push({ x: event.x, r: 6, age: 0 });
    } else if (event.type === 'nibble') {
      burst(event.x, SURF, 7, '#cfeeff', 70);
      ripples.push({ x: event.x, r: 4, age: 0 });
    } else if (event.type === 'hook' || event.type === 'catch') {
      burst(event.x, Math.min(event.y, SURF), 46, '#ffe9b0', 200);
      ripples.push({ x: event.x, r: 10, age: 0 });
    } else if (event.type === 'snap' || event.type === 'slip') {
      burst(event.x, Math.min(event.y, SURF + 30), 26, '#ffd9d2', 150);
    } else if (event.type === 'jig') {
      burst(event.x, event.y, 8, '#a8d8ff', 45, -40, 0.9);
    }
  }

  // ---- scenery ------------------------------------------------------------
  function drawSky(world, t) {
    const phase = world.phase();
    const grad = ctx.createLinearGradient(0, 0, 0, SURF + 30);
    grad.addColorStop(0, phase.sky[0]);
    grad.addColorStop(0.62, phase.sky[1]);
    grad.addColorStop(1, phase.sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, SURF + 30);
    const starAlpha = 0.25 + phase.glow * 0.65;
    for (const star of STARS) {
      ctx.globalAlpha = starAlpha * (0.55 + 0.45 * Math.sin(t * 1.6 + star.tw));
      ctx.fillStyle = '#eaf2ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The moon climbs as the night deepens, then sinks toward dawn.
    const f = world.nightFrac();
    const moonX = 1010 + f * 180;
    const moonY = 150 - Math.sin(Math.min(1, f * 1.15) * Math.PI) * 92;
    const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
    halo.addColorStop(0, 'rgba(240,246,255,0.5)');
    halo.addColorStop(1, 'rgba(240,246,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(moonX - 130, moonY - 130, 260, 260);
    ctx.fillStyle = '#f4f7ff';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,205,235,0.55)';
    for (const [dx, dy, r] of [[-9, -6, 6], [10, 8, 8], [4, -14, 4], [-14, 10, 4]]) {
      ctx.beginPath();
      ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far headlands, two ridges of silhouette.
    for (const [base, amp, color] of [[SURF, 66, 'rgba(16,24,54,0.75)'], [SURF, 40, 'rgba(10,16,40,0.92)']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, base);
      for (let x = 0; x <= W; x += 40) {
        ctx.lineTo(x, base - amp * (0.45 + 0.55 * Math.abs(Math.sin(x * 0.004 + amp))) - 8);
      }
      ctx.lineTo(W, base);
      ctx.closePath();
      ctx.fill();
    }
    // A distant lighthouse keeping its own watch.
    ctx.fillStyle = '#0a1230';
    ctx.fillRect(1206, SURF - 74, 16, 74);
    const beam = 0.35 + 0.3 * Math.sin(t * 0.7);
    const lamp = ctx.createRadialGradient(1214, SURF - 78, 2, 1214, SURF - 78, 60);
    lamp.addColorStop(0, `rgba(255,214,140,${beam})`);
    lamp.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(1154, SURF - 138, 120, 120);
    ctx.fillStyle = '#ffd98c';
    ctx.beginPath();
    ctx.arc(1214, SURF - 78, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWater(world, t) {
    const grad = ctx.createLinearGradient(0, SURF, 0, H);
    grad.addColorStop(0, PALETTE.waterTop);
    grad.addColorStop(0.45, PALETTE.waterMid);
    grad.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, SURF, W, H - SURF);
    // Moonlight shafts slanting down.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = 700 + i * 130 + Math.sin(t * 0.22 + i * 2) * 26;
      const shaft = ctx.createLinearGradient(x, SURF, x - 90, H);
      shaft.addColorStop(0, 'rgba(140,190,255,0.10)');
      shaft.addColorStop(1, 'rgba(140,190,255,0)');
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(x, SURF);
      ctx.lineTo(x + 54, SURF);
      ctx.lineTo(x - 36, H);
      ctx.lineTo(x - 110, H);
      ctx.closePath();
      ctx.fill();
    }
    // Lantern light spilling into the shallows by the pier.
    const spill = ctx.createRadialGradient(300, SURF + 10, 10, 300, SURF + 10, 330 + world.state.gear.lantern * 70);
    spill.addColorStop(0, 'rgba(255,184,77,0.20)');
    spill.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = spill;
    ctx.fillRect(0, SURF, 760, 420);
    ctx.restore();
    // Plankton motes drifting in the light.
    for (const mote of PLANKTON) {
      const x = mote.x + Math.sin(t * 0.3 + mote.ph) * 12;
      const y = mote.y + Math.cos(t * 0.22 + mote.ph) * 8;
      ctx.globalAlpha = 0.16 + 0.14 * Math.sin(t * 1.3 + mote.ph * 3);
      ctx.fillStyle = '#bfe6ff';
      ctx.beginPath();
      ctx.arc(x, y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawBed(world, t);
    // Surface line with a moon glitter path.
    ctx.strokeStyle = 'rgba(190,226,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = SURF + Math.sin(x * 0.045 + t * 2.2) * 1.8;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < 46; i++) {
      const x = 820 + ((i * 47.3 + t * 26) % 430);
      const y = SURF + 4 + (i % 7) * 3.4;
      ctx.globalAlpha = 0.1 + 0.22 * Math.abs(Math.sin(t * 2.6 + i * 1.9));
      ctx.fillStyle = '#eaf4ff';
      ctx.fillRect(x, y, 12 + (i % 4) * 7, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  function drawBed(world, t) {
    const spot = world.state.spot;
    // Sand shelf.
    ctx.fillStyle = spot === 'channel' ? '#0d2440' : '#14324e';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, FIELD.bedY + 6);
    for (let x = 0; x <= W; x += 60) ctx.lineTo(x, FIELD.bedY + Math.sin(x * 0.011) * 7);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    for (const rock of ROCKS) {
      ctx.fillStyle = '#1b3a58';
      ctx.beginPath();
      ctx.ellipse(rock.x, FIELD.bedY + 8, rock.w / 2, rock.h, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(150,200,240,0.16)';
      ctx.beginPath();
      ctx.ellipse(rock.x - 6, FIELD.bedY + 2, rock.w / 3, rock.h * 0.55, 0, Math.PI, 0);
      ctx.fill();
    }
    // Kelp fronds: a forest at the kelp bed, a few strays elsewhere.
    const fronds = spot === 'kelp' ? 26 : spot === 'pier' ? 7 : 4;
    for (let i = 0; i < fronds; i++) {
      const x = 370 + (i * 173.7) % 880;
      const height = 120 + (i % 5) * 42;
      const sway = Math.sin(t * 0.9 + i * 1.4) * 16;
      ctx.strokeStyle = i % 2 ? 'rgba(46,140,100,0.75)' : 'rgba(34,110,84,0.8)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, FIELD.bedY + 4);
      ctx.quadraticCurveTo(x + sway * 0.4, FIELD.bedY - height * 0.55, x + sway, FIELD.bedY - height);
      ctx.stroke();
      ctx.fillStyle = 'rgba(80,190,130,0.55)';
      for (let leaf = 1; leaf <= 3; leaf++) {
        const ly = FIELD.bedY - height * leaf / 3.6;
        const lx = x + sway * leaf / 4;
        ctx.beginPath();
        ctx.ellipse(lx + (leaf % 2 ? 11 : -11), ly, 13, 5, leaf % 2 ? 0.6 : -0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shells and a lost bottle on the sand, small stories.
    ctx.fillStyle = 'rgba(240,220,190,0.7)';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.ellipse(360 + (i * 211.3) % 880, FIELD.bedY + 12 + (i % 3) * 5, 6, 3.4, 0, Math.PI, 0);
      ctx.fill();
    }
  }

  // ---- fish -----------------------------------------------------------------
  function drawFish(f, t, hooked) {
    const s = f.species;
    const len = s.len * (hooked ? 0.75 + Math.min(1, f.kg / s.size[1]) * 0.45 : 0.92);
    const girth = len * s.girth * 0.5;
    const wag = Math.sin(f.phase) * (hooked ? 0.34 : 0.2);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir, 1);
    if (hooked) ctx.rotate(Math.sin(f.phase * 0.6) * 0.16);
    // Glow halo for the lit species.
    if (s.pattern === 'glowline') {
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.85);
      halo.addColorStop(0, 'rgba(110,210,255,0.30)');
      halo.addColorStop(1, 'rgba(110,210,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-len, -len * 0.8, len * 2, len * 1.6);
    }
    // Tail fin, wagging.
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.42, 0);
    ctx.quadraticCurveTo(-len * 0.66, -girth * 1.15 + wag * len * 0.22, -len * 0.72, -girth * 1.5 + wag * len * 0.3);
    ctx.quadraticCurveTo(-len * 0.6, wag * len * 0.18, -len * 0.72, girth * 1.5 + wag * len * 0.3);
    ctx.quadraticCurveTo(-len * 0.66, girth * 1.15 + wag * len * 0.22, -len * 0.42, 0);
    ctx.fill();
    // Body: a tapered lens, nose to the right.
    const bodyGrad = ctx.createLinearGradient(0, -girth, 0, girth);
    bodyGrad.addColorStop(0, s.body);
    bodyGrad.addColorStop(0.72, s.body);
    bodyGrad.addColorStop(1, s.belly);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(len * 0.52, 0);
    ctx.quadraticCurveTo(len * 0.2, -girth * 1.18, -len * 0.28, -girth * 0.72);
    ctx.quadraticCurveTo(-len * 0.5, -girth * 0.3, -len * 0.5, 0);
    ctx.quadraticCurveTo(-len * 0.5, girth * 0.3, -len * 0.28, girth * 0.72);
    ctx.quadraticCurveTo(len * 0.2, girth * 1.18, len * 0.52, 0);
    ctx.fill();
    // Pattern clipped to the body.
    ctx.save();
    ctx.clip();
    if (s.pattern === 'bars') {
      ctx.fillStyle = 'rgba(20,16,40,0.34)';
      for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.34 + i * len * 0.2, -girth * 1.3, len * 0.075, girth * 2.6);
    } else if (s.pattern === 'spots') {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.36 + (i % 3) * len * 0.3, -girth * 0.55 + Math.floor(i / 3) * girth * 0.55, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (s.pattern === 'scales') {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1.4;
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 5; col++) {
          ctx.beginPath();
          ctx.arc(-len * 0.32 + col * len * 0.17, -girth * 0.5 + row * girth * 0.5, len * 0.085, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
    } else if (s.pattern === 'stripe') {
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fillRect(-len * 0.5, -girth * 0.16, len, girth * 0.32);
    } else if (s.pattern === 'glowline') {
      for (let i = 0; i < 6; i++) {
        const gx = -len * 0.36 + i * len * 0.15;
        const pulse = 0.65 + 0.35 * Math.sin(t * 3.2 + i * 0.9 + f.phase * 0.2);
        ctx.fillStyle = `rgba(140,235,255,${pulse})`;
        ctx.beginPath();
        ctx.arc(gx, girth * 0.34, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(140,235,255,0.5)';
      ctx.fillRect(-len * 0.44, -girth * 0.1, len * 0.9, 2.4);
    }
    ctx.restore();
    // Dorsal and pectoral fins.
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.18, -girth * 0.86);
    ctx.quadraticCurveTo(len * 0.02, -girth * 1.72, len * 0.2, -girth * 0.8);
    ctx.quadraticCurveTo(0, -girth * 0.62, -len * 0.18, -girth * 0.86);
    ctx.fill();
    ctx.save();
    ctx.translate(len * 0.16, girth * 0.34);
    ctx.rotate(0.7 + wag * 0.7);
    ctx.beginPath();
    ctx.ellipse(0, girth * 0.4, len * 0.07, girth * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Gill curve, eye, mouth.
    ctx.strokeStyle = 'rgba(10,16,38,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, girth * 0.78, -0.9, 0.9);
    ctx.stroke();
    ctx.fillStyle = '#0a1024';
    ctx.beginPath();
    ctx.arc(len * 0.38, -girth * 0.28, Math.max(2.4, girth * 0.17), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(len * 0.4, -girth * 0.34, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,16,38,0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(len * 0.47, girth * 0.14, girth * 0.2, 0.4, 2.4);
    ctx.stroke();
    ctx.restore();
  }

  // ---- pier, angler, line -----------------------------------------------------
  function rodTip(state, t) {
    let x = ANGLER.tipX, y = ANGLER.tipY + Math.sin(t * 1.4) * 2;
    if (state.mode === MODE.CHARGING) { x -= state.power * 34; y -= state.power * 26; }
    if (state.mode === MODE.FIGHT && state.fight) {
      x += state.fight.tension * 46;
      y += state.fight.tension * 52;
    }
    if (state.mode === MODE.BITE) y += 12;
    return { x, y };
  }

  function drawPier(world, t) {
    const state = world.state;
    // Pilings down into the water, with their reflections of lantern light.
    for (const px of [52, 150, 252, 330]) {
      ctx.fillStyle = '#241a2e';
      ctx.fillRect(px, ANGLER.deckY - 6, 17, FIELD.bedY - ANGLER.deckY + 10);
      ctx.fillStyle = 'rgba(255,184,77,0.13)';
      ctx.fillRect(px + 13, SURF + 6, 4, 150 + Math.sin(t * 2 + px) * 12);
    }
    // Deck planks.
    ctx.fillStyle = '#3a2a3e';
    ctx.fillRect(0, ANGLER.deckY - 14, 372, 16);
    ctx.fillStyle = '#4a3650';
    for (let x = 4; x < 372; x += 34) ctx.fillRect(x, ANGLER.deckY - 14, 30, 5);
    ctx.fillStyle = 'rgba(255,184,77,0.16)';
    ctx.fillRect(120, ANGLER.deckY - 14, 210, 4);
    // Crates, a bucket, coiled rope: the working clutter of the pier.
    ctx.fillStyle = '#2e2138';
    ctx.fillRect(26, ANGLER.deckY - 52, 52, 38);
    ctx.fillRect(36, ANGLER.deckY - 84, 40, 32);
    ctx.strokeStyle = 'rgba(220,190,150,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(26, ANGLER.deckY - 52, 52, 38);
    ctx.fillStyle = '#5a6a86';
    ctx.beginPath();
    ctx.moveTo(268, ANGLER.deckY - 14);
    ctx.lineTo(276, ANGLER.deckY - 42);
    ctx.lineTo(302, ANGLER.deckY - 42);
    ctx.lineTo(308, ANGLER.deckY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,190,150,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(112, ANGLER.deckY - 16 - i * 4, 26 - i * 5, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawAngler(world, t);
    drawLantern(world, t);
  }

  function drawLantern(world, t) {
    const state = world.state;
    const x = 342, y = ANGLER.deckY - 58;
    ctx.strokeStyle = '#1c1428';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, ANGLER.deckY - 12);
    ctx.lineTo(x, y - 26);
    ctx.quadraticCurveTo(x, y - 40, x + 16, y - 38);
    ctx.stroke();
    const flicker = 0.9 + 0.1 * Math.sin(t * 11) + 0.05 * Math.sin(t * 23);
    const radius = (190 + state.gear.lantern * 55) * flicker;
    const glow = ctx.createRadialGradient(x + 16, y - 24, 4, x + 16, y - 24, radius);
    glow.addColorStop(0, 'rgba(255,190,90,0.55)');
    glow.addColorStop(0.35, 'rgba(255,170,70,0.18)');
    glow.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x + 16 - radius, y - 24 - radius, radius * 2, radius * 2);
    // The lantern itself.
    ctx.fillStyle = '#141021';
    rr(ctx, x + 6, y - 40, 20, 30, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd98c';
    rr(ctx, x + 10, y - 35, 12, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath();
    ctx.ellipse(x + 16, y - 25, 3.4, 6.5 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAngler(world, t) {
    const state = world.state;
    const tip = rodTip(state, t);
    const hipX = ANGLER.x, hipY = ANGLER.deckY - 62;
    const shoulderX = hipX + 8, shoulderY = hipY - 52;
    const lean = state.mode === MODE.FIGHT && state.fight ? state.fight.tension * 16 : 0;
    ctx.lineCap = 'round';
    // Legs and boots.
    ctx.strokeStyle = '#1c1a30';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX - 16, ANGLER.deckY - 16);
    ctx.moveTo(hipX + 4, hipY);
    ctx.lineTo(hipX + 26, ANGLER.deckY - 16);
    ctx.stroke();
    // Coat: a long oilskin silhouette with a lantern-lit edge.
    ctx.fillStyle = '#27355c';
    ctx.beginPath();
    ctx.moveTo(shoulderX - 17, shoulderY);
    ctx.quadraticCurveTo(shoulderX + 20 + lean, shoulderY + 6, hipX + 24, hipY + 26);
    ctx.lineTo(hipX - 22, hipY + 26);
    ctx.quadraticCurveTo(shoulderX - 20, shoulderY + 34, shoulderX - 17, shoulderY);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,184,77,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(shoulderX + 16 + lean, shoulderY + 8);
    ctx.quadraticCurveTo(hipX + 24, hipY + 10, hipX + 23, hipY + 26);
    ctx.stroke();
    // Scarf.
    ctx.fillStyle = '#c84a5a';
    ctx.beginPath();
    ctx.ellipse(shoulderX + 2, shoulderY + 2, 15, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(shoulderX - 8, shoulderY + 4);
    ctx.quadraticCurveTo(shoulderX - 30, shoulderY + 22 + Math.sin(t * 2.2) * 4, shoulderX - 24, shoulderY + 44);
    ctx.lineTo(shoulderX - 6, shoulderY + 30);
    ctx.closePath();
    ctx.fill();
    // Head and sou'wester hat.
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath();
    ctx.arc(shoulderX + 4 + lean * 0.5, shoulderY - 18, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath();
    ctx.ellipse(shoulderX + 2 + lean * 0.5, shoulderY - 26, 24, 7, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(shoulderX + 2 + lean * 0.5, shoulderY - 27, 13, Math.PI, 0);
    ctx.fill();
    // Arms to the rod handle.
    const handX = shoulderX + 44 + lean, handY = shoulderY + 30;
    ctx.strokeStyle = '#27355c';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(shoulderX + 8, shoulderY + 12);
    ctx.quadraticCurveTo(shoulderX + 34, shoulderY + 34, handX, handY);
    ctx.stroke();
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath();
    ctx.arc(handX, handY, 6, 0, Math.PI * 2);
    ctx.fill();
    // The rod, bending under load.
    const bend = state.mode === MODE.FIGHT && state.fight ? state.fight.tension : state.mode === MODE.CHARGING ? state.power * 0.6 : 0.12;
    ctx.strokeStyle = state.gear.rod >= 3 ? '#7fd8c8' : '#6e4a2f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(handX - 26, handY + 12);
    ctx.quadraticCurveTo(
      handX + (tip.x - handX) * 0.55, handY + (tip.y - handY) * 0.4 - bend * 26,
      tip.x, tip.y,
    );
    ctx.stroke();
    // Reel.
    ctx.fillStyle = '#c8d4e8';
    ctx.beginPath();
    ctx.arc(handX + 4, handY + 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a6a86';
    ctx.beginPath();
    ctx.arc(handX + 4, handY + 12, 3, 0, Math.PI * 2);
    ctx.fill();
    return { tip, handX, handY };
  }

  function drawLine(world, t, tip) {
    const state = world.state;
    const b = state.baitPos;
    ctx.lineCap = 'round';
    if (state.mode === MODE.FIGHT && state.fight) {
      const f = state.fight.fish;
      const tension = state.fight.tension;
      ctx.strokeStyle = tension > 0.85 ? 'rgba(255,140,120,0.95)' : 'rgba(230,242,255,0.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      const sag = (1 - tension) * 70;
      ctx.quadraticCurveTo((tip.x + f.x) / 2, Math.max(tip.y, f.y) + sag - 40, f.x + f.dir * f.species.len * 0.4, f.y);
      ctx.stroke();
      return;
    }
    if (!b) {
      // A short leader dangling from the tip, bait swinging.
      const swing = Math.sin(t * 1.8) * 9;
      ctx.strokeStyle = 'rgba(230,242,255,0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(tip.x + 8, tip.y + 34, tip.x + swing, tip.y + 62);
      ctx.stroke();
      drawBait(state, tip.x + swing, tip.y + 66, t);
      return;
    }
    ctx.strokeStyle = 'rgba(230,242,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    if (state.mode === MODE.CASTING) {
      ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, b.y) - 30, b.x, b.y);
    } else {
      // Line to the bobber, then down to the bait at its depth.
      ctx.quadraticCurveTo((tip.x + b.x) / 2, SURF - 46, b.x, SURF + 2);
      ctx.moveTo(b.x, SURF + 2);
      ctx.quadraticCurveTo(b.x + Math.sin(t * 1.6) * 7, (SURF + b.y) / 2, b.x, b.y);
    }
    ctx.stroke();
    if (state.mode !== MODE.CASTING) {
      // Bobber, dipping on nibbles and plunging on the bite.
      let dip = Math.sin(t * 2.4) * 2;
      if (state.nibble && state.mode === MODE.WAITING) dip += 5 + Math.sin(t * 14) * 2;
      if (state.mode === MODE.BITE) dip += 13;
      ctx.fillStyle = '#e5534b';
      ctx.beginPath();
      ctx.arc(b.x, SURF + dip, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f2f6ff';
      ctx.beginPath();
      ctx.arc(b.x, SURF + dip, 8, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(b.x, SURF + dip - 8);
      ctx.lineTo(b.x, SURF + dip - 17);
      ctx.stroke();
      if (state.mode === MODE.BITE) {
        text(ctx, '!', b.x, SURF - 52 + Math.sin(t * 10) * 4, { size: 44, color: PALETTE.gold, font: FONT, align: 'center', weight: 'bold' });
      }
    }
    drawBait(state, b.x, b.y, t);
  }

  function drawBait(state, x, y, t) {
    const bait = state.bait;
    if (bait === 'glow') {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 52);
      glow.addColorStop(0, 'rgba(140,255,190,0.75)');
      glow.addColorStop(1, 'rgba(140,255,190,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 52, y - 52, 104, 104);
      ctx.fillStyle = '#b8ffd2';
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 5.5, Math.sin(t * 3) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (bait === 'spoon') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 5) * 0.7);
      ctx.fillStyle = '#e8f2ff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9fb8d8';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (bait === 'shrimp') {
      ctx.strokeStyle = '#ffb0a0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0.4, 4.6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,176,160,0.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 6, y - 4 + i * 4);
        ctx.lineTo(x + 15, y - 8 + i * 5);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#e88aa0';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const px = x - 10 + i * 2;
        const py = y + Math.sin(i * 1.4 + t * 4) * 3.4;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // The hook.
    ctx.strokeStyle = '#d8e4f4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 3, y + 8, 5, -0.4, 3.6);
    ctx.stroke();
  }

  // ---- interface ---------------------------------------------------------------
  function clockText(world) {
    const total = NIGHT.startHour + world.nightFrac() * 10;
    const hour = Math.floor(total) % 24;
    const minute = Math.floor((total % 1) * 60);
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  function drawHud(world, t) {
    const state = world.state;
    panel(ctx, 12, 10, 1018, 44);
    text(ctx, 'Lantern Tide', 28, 33, { size: 21, font: FONT, weight: 'bold', color: PALETTE.gold });
    text(ctx, `Night ${state.night}`, 178, 33, { size: 15, color: PALETTE.muted });
    // Night progress with phase ticks.
    const barX = 262, barW = 300;
    rr(ctx, barX, 26, barW, 13, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fill();
    const fill = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    fill.addColorStop(0, '#e88a5a');
    fill.addColorStop(0.5, '#7fa8e8');
    fill.addColorStop(1, '#f2c94c');
    rr(ctx, barX, 26, barW * world.nightFrac(), 13, 6);
    ctx.fillStyle = fill;
    ctx.fill();
    text(ctx, `${clockText(world)} · ${world.phase().name}`, barX + barW + 14, 33, { size: 15, color: PALETTE.text });
    text(ctx, `◉ ${state.coins}`, 790, 33, { size: 17, color: PALETTE.gold, weight: 'bold' });
    const targetMet = state.nightCoins >= NIGHT.targetCoins;
    text(ctx, `Tonight ${state.nightCoins} / ${NIGHT.targetCoins}`, 856, 33,
      { size: 15, color: targetMet ? PALETTE.good : PALETTE.muted });
    for (const button of hitButtons(state)) {
      if (button.y > 60) continue;
      rr(ctx, button.x, button.y, button.w, button.h, 9);
      ctx.fillStyle = 'rgba(20,32,66,0.9)';
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      const label = { log: 'Log', shop: 'Shop', pause: state.paused ? '▶' : '❚❚' }[button.id] ?? button.id;
      text(ctx, label, button.x + button.w / 2, button.y + button.h / 2, { size: 15, align: 'center', weight: 'bold' });
    }
    // Weather and catch count, under the bar.
    text(ctx, `${state.weather.name} — ${state.weather.blurb}`, 16, 72, { size: 14, color: 'rgba(220,235,255,0.85)' });
    text(ctx, `Caught ${state.caught} · Lost ${state.lost}`, W - 16, 72, { size: 14, color: 'rgba(220,235,255,0.85)', align: 'right' });
    if (state.toast && state.time < state.toast.until && state.mode !== MODE.FIGHT) {
      const w = ctx.measureText(state.toast.text).width;
      panel(ctx, W / 2 - Math.max(240, w / 2 + 36), 84, Math.max(480, w + 72), 40);
      text(ctx, state.toast.text, W / 2, 105, { size: 16, align: 'center' });
    }
  }

  function promptFor(state) {
    switch (state.mode) {
      case MODE.IDLE: return 'Hold SPACE or press and hold to charge the cast · 1/2/3 spot · Q/E bait · B shop · L log';
      case MODE.CHARGING: return 'Release to cast — farther water, deeper fish';
      case MODE.CASTING: return '…';
      case MODE.WAITING: return state.nibble
        ? 'Nibbles… wait for the plunge, then strike!'
        : 'W/S sink or lift the bait · tap SPACE to jig · A/D drift · X reel in';
      case MODE.BITE: return 'STRIKE! SPACE or click — now!';
      case MODE.FIGHT: return 'Hold to reel, release to ease · A/D lean against the run · keep tension out of the red';
      case MODE.CAUGHT: return 'SPACE to keep fishing';
      default: return '';
    }
  }

  function drawBottom(world) {
    const state = world.state;
    if (state.mode === MODE.TITLE || state.mode === MODE.OVER) return;
    // Spot tabs and bait, bottom left.
    for (const button of hitButtons(state)) {
      if (button.y < H - 60) continue;
      const active = button.id === `spot-${state.spot}`;
      rr(ctx, button.x, button.y, button.w, button.h, 9);
      ctx.fillStyle = active ? 'rgba(242,201,76,0.92)' : 'rgba(10,16,38,0.82)';
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      let label = '';
      if (button.id.startsWith('spot-')) {
        const spot = SPOTS.find((s) => `spot-${s.id}` === button.id);
        label = `${spot.key} ${spot.name}`;
      } else {
        label = `Bait: ${BAITS.find((b) => b.id === state.bait).name} ▸`;
      }
      text(ctx, label, button.x + button.w / 2, button.y + button.h / 2,
        { size: 14, align: 'center', weight: 'bold', color: active ? '#241a08' : PALETTE.text });
    }
    panel(ctx, 566, H - 48, 700, 34);
    text(ctx, promptFor(state), 916, H - 30, { size: 14.5, align: 'center', color: state.mode === MODE.BITE ? PALETTE.gold : PALETTE.text });
  }

  function drawMeters(world, t) {
    const state = world.state;
    if (state.mode === MODE.CHARGING) {
      const x = ANGLER.x - 30, y = 96, w = 230;
      panel(ctx, x - 14, y - 30, w + 28, 62);
      text(ctx, 'CAST', x, y - 14, { size: 13, color: PALETTE.muted, weight: 'bold' });
      rr(ctx, x, y, w, 16, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fill();
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#7fe0a8');
      grad.addColorStop(0.75, '#f2c94c');
      grad.addColorStop(1, '#ff7a6e');
      rr(ctx, x, y, w * state.power, 16, 8);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    if (state.mode === MODE.WAITING || state.mode === MODE.BITE) {
      // Depth gauge down the right edge, bands named, bait marked.
      const x = W - 96, top = depthToY(0), bot = depthToY(1);
      panel(ctx, x - 12, top - 34, 92, bot - top + 52);
      text(ctx, 'DEPTH', x + 34, top - 18, { size: 12, color: PALETTE.muted, align: 'center', weight: 'bold' });
      for (const band of BANDS) {
        const y1 = depthToY(band.from), y2 = depthToY(band.to);
        ctx.fillStyle = 'rgba(127,168,232,0.10)';
        ctx.fillRect(x, y1, 30, y2 - y1);
        text(ctx, band.name, x + 36, (y1 + y2) / 2, { size: 11.5, color: PALETTE.muted });
      }
      const by = depthToY(state.baitPos.depth);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(x - 4, by);
      ctx.lineTo(x + 8, by - 7);
      ctx.lineTo(x + 8, by + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x + 8, by - 1.5, 22, 3);
    }
    if (state.mode === MODE.FIGHT && state.fight) {
      const fight = state.fight;
      const x = 430, y = 96, w = 470;
      panel(ctx, x - 18, y - 36, w + 36, 104);
      text(ctx, fight.fish.species.name, x, y - 16, { size: 18, font: FONT, weight: 'bold' });
      const phaseLabel = { run: 'IT RUNS — ease off!', dive: 'IT DIVES — hold steady', rest: 'It rests — reel now!' }[fight.phase];
      text(ctx, phaseLabel, x + w, y - 16, { size: 15, align: 'right', color: fight.phase === 'rest' ? PALETTE.good : PALETTE.danger, weight: 'bold' });
      // Tension bar with the sweet zone marked.
      rr(ctx, x, y, w, 20, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fill();
      ctx.fillStyle = 'rgba(127,224,168,0.35)';
      ctx.fillRect(x + w * 0.32, y, w * 0.53, 20);
      ctx.fillStyle = 'rgba(255,122,110,0.5)';
      ctx.fillRect(x + w * 0.88, y, w * 0.12, 20);
      const tension = Math.min(1, fight.tension);
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#7fa8e8');
      grad.addColorStop(0.6, '#f2c94c');
      grad.addColorStop(1, '#ff5040');
      rr(ctx, x, y, w * tension, 20, 10);
      ctx.fillStyle = grad;
      ctx.fill();
      text(ctx, 'TENSION', x, y + 34, { size: 11.5, color: PALETTE.muted, weight: 'bold' });
      // Line still out, and the fish tiring.
      rr(ctx, x + 92, y + 27, w - 92, 12, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fill();
      rr(ctx, x + 92, y + 27, (w - 92) * (1 - fight.dist), 12, 6);
      ctx.fillStyle = '#7fd8c8';
      ctx.fill();
      text(ctx, fight.stamina > 0.55 ? 'Strong' : fight.stamina > 0.25 ? 'Tiring…' : 'Nearly spent', x + w, y + 52,
        { size: 13, align: 'right', color: PALETTE.muted });
    }
  }

  function drawCatchCard(world, t) {
    const state = world.state;
    const c = state.lastCatch;
    if (!c) return;
    const x = 400, y = 150, w = 520, h = 330;
    panel(ctx, x, y, w, h);
    ctx.strokeStyle = c.species.rarity === 'Legendary' ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = 2.5;
    rr(ctx, x, y, w, h, 14);
    ctx.stroke();
    text(ctx, c.isNew ? 'NEW SPECIES FOR THE LOG' : 'CAUGHT', x + w / 2, y + 36,
      { size: 14, color: PALETTE.gold, align: 'center', weight: 'bold' });
    text(ctx, c.species.name, x + w / 2, y + 74, { size: 34, font: FONT, align: 'center', weight: 'bold' });
    text(ctx, `${c.species.rarity} · ${c.kg.toFixed(2)} kg · ${(c.kg * 38 + 14).toFixed(0)} cm`, x + w / 2, y + 108,
      { size: 17, color: PALETTE.muted, align: 'center' });
    // The fish itself, swimming in its card, scaled up so a minnow still poses.
    ctx.save();
    ctx.translate(x + w / 2, y + 178);
    const cardScale = Math.max(1.15, 190 / c.species.len);
    ctx.scale(cardScale, cardScale);
    drawFish({ species: c.species, x: 0, y: 0, dir: 1, phase: t * 6, kg: c.species.size[1] }, t, true);
    ctx.restore();
    text(ctx, `“${c.species.note}”`, x + w / 2, y + 242, { size: 15.5, font: FONT, color: PALETTE.muted, align: 'center' });
    text(ctx, `Sold for ◉ ${c.coins}${c.clean ? '  ·  clean fight +25%' : ''}`, x + w / 2, y + 280,
      { size: 20, color: PALETTE.gold, align: 'center', weight: 'bold' });
    text(ctx, 'SPACE to cast again', x + w / 2, y + 310, { size: 14, color: PALETTE.muted, align: 'center' });
  }

  function drawTitle(world, t) {
    ctx.fillStyle = 'rgba(6,10,28,0.34)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'LANTERN TIDE', W / 2 + 130, 128, { size: 76, font: FONT, align: 'center', weight: 'bold', color: '#fff3d0' });
    text(ctx, 'one pier, one lantern, twelve kinds of fish', W / 2 + 130, 178,
      { size: 21, font: FONT, align: 'center', color: PALETTE.muted });
    panel(ctx, 560, 216, 560, 252);
    const lines = [
      ['Hold & release', 'charge and cast to farther water'],
      ['W / S', 'sink or lift the bait to the fish’s depth'],
      ['Tap SPACE', 'jig the bait — spoons love it'],
      ['On the plunge', 'strike! Too soon scares it, too late loses it'],
      ['Hold / release', 'reel when it rests, ease when it runs'],
      ['A / D', 'lean the rod against the run'],
      ['1 · 2 · 3', 'pier, kelp bed, deep channel'],
      ['B shop · L log', 'better gear, and the record of the bay'],
    ];
    lines.forEach(([key, what], i) => {
      text(ctx, key, 592, 246 + i * 28, { size: 15.5, color: PALETTE.gold, weight: 'bold' });
      text(ctx, what, 742, 246 + i * 28, { size: 15.5 });
    });
    const pulse = 0.72 + 0.28 * Math.sin(t * 3.4);
    ctx.globalAlpha = pulse;
    text(ctx, `Press SPACE to fish the night — earn ${NIGHT.targetCoins} coins by dawn`, W / 2 + 130, 522,
      { size: 21, font: FONT, align: 'center', weight: 'bold', color: PALETTE.gold });
    ctx.globalAlpha = 1;
  }

  function drawOver(world) {
    const state = world.state;
    ctx.fillStyle = 'rgba(6,10,28,0.45)';
    ctx.fillRect(0, 0, W, H);
    const met = state.nightCoins >= NIGHT.targetCoins;
    panel(ctx, 380, 130, 560, 400);
    text(ctx, met ? 'A RICH NIGHT' : 'DAWN, ALREADY', 660, 182, { size: 40, font: FONT, align: 'center', weight: 'bold', color: '#fff3d0' });
    text(ctx, met
      ? 'The harbour bell rings and your basket is heavy.'
      : 'The lantern gutters out. The fish keep their secrets — most of them.',
      660, 222, { size: 16, font: FONT, color: PALETTE.muted, align: 'center' });
    const rows = [
      ['Earned tonight', `◉ ${state.nightCoins}  (target ${NIGHT.targetCoins})`],
      ['Fish caught', `${state.caught} of ${state.hooked} hooked`],
      ['Lost', `${state.lost}`],
      ['Best catch', state.bestCatch ? `${state.bestCatch.name} · ${state.bestCatch.kg.toFixed(2)} kg · ◉ ${state.bestCatch.coins}` : '—'],
      ['Species in the log', `${SPECIES.filter((s) => state.log[s.id].count > 0).length} of ${SPECIES.length}`],
      ['Purse', `◉ ${state.coins}`],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, 440, 272 + i * 36, { size: 16.5, color: PALETTE.muted });
      text(ctx, value, 880, 272 + i * 36, { size: 16.5, align: 'right', weight: 'bold' });
    });
    text(ctx, 'SPACE for the next night — gear and log carry over', 660, 498,
      { size: 16, font: FONT, align: 'center', color: PALETTE.gold, weight: 'bold' });
  }

  function drawShop(world) {
    const state = world.state;
    ctx.fillStyle = 'rgba(6,10,28,0.5)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 310, 104, 660, 540);
    text(ctx, 'The Tackle Shed', 348, 140, { size: 30, font: FONT, weight: 'bold', color: '#fff3d0' });
    text(ctx, `Purse ◉ ${state.coins}`, 700, 140, { size: 18, color: PALETTE.gold, weight: 'bold' });
    text(ctx, '✕', 950, 137, { size: 20, align: 'center', color: PALETTE.muted });
    text(ctx, 'BAITS — each speaks to different fish', 348, 178, { size: 13, color: PALETTE.muted, weight: 'bold' });
    BAITS.forEach((bait, i) => {
      const y = 196 + i * 52;
      const owned = state.ownedBaits[bait.id];
      const active = state.bait === bait.id;
      rr(ctx, 348, y, 584, 44, 10);
      ctx.fillStyle = active ? 'rgba(242,201,76,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.fill();
      text(ctx, bait.name, 366, y + 15, { size: 16.5, weight: 'bold', color: active ? PALETTE.gold : PALETTE.text });
      text(ctx, bait.blurb, 366, y + 33, { size: 13.5, color: PALETTE.muted });
      if (active) text(ctx, 'ON THE HOOK', 905, y + 22, { size: 13, align: 'center', color: PALETTE.gold, weight: 'bold' });
      else {
        const afford = owned || state.coins >= bait.price;
        rr(ctx, 846, y + 4, 118, 36, 9);
        ctx.fillStyle = afford ? 'rgba(127,224,168,0.9)' : 'rgba(255,255,255,0.14)';
        ctx.fill();
        text(ctx, owned ? 'Use it' : `◉ ${bait.price}`, 905, y + 22,
          { size: 15, align: 'center', weight: 'bold', color: afford ? '#0d2a1a' : PALETTE.muted });
      }
    });
    text(ctx, 'GEAR — changes the cast and the fight', 348, 410, { size: 13, color: PALETTE.muted, weight: 'bold' });
    GEAR.forEach((track, i) => {
      const y = 428 + i * 52;
      const level = state.gear[track.id];
      const current = track.levels[level];
      const next = track.levels[level + 1];
      rr(ctx, 348, y, 584, 44, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fill();
      text(ctx, `${track.name}: ${current.name}`, 366, y + 15, { size: 16.5, weight: 'bold' });
      text(ctx, next ? `Next: ${next.name} — ${next.blurb}` : current.blurb, 366, y + 33, { size: 13.5, color: PALETTE.muted });
      // Level pips.
      for (let pip = 0; pip < track.levels.length; pip++) {
        ctx.fillStyle = pip <= level ? PALETTE.gold : 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.arc(760 + pip * 18, y + 22, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (next) {
        const afford = state.coins >= next.price;
        rr(ctx, 846, y + 4, 118, 36, 9);
        ctx.fillStyle = afford ? 'rgba(127,224,168,0.9)' : 'rgba(255,255,255,0.14)';
        ctx.fill();
        text(ctx, `◉ ${next.price}`, 905, y + 22, { size: 15, align: 'center', weight: 'bold', color: afford ? '#0d2a1a' : PALETTE.muted });
      } else {
        text(ctx, 'FINEST', 905, y + 22, { size: 13, align: 'center', color: PALETTE.gold, weight: 'bold' });
      }
    });
    text(ctx, 'B or Esc to close — the night waits while you shop', 640, 620, { size: 14, color: PALETTE.muted, align: 'center' });
  }

  function drawLog(world, t) {
    const state = world.state;
    ctx.fillStyle = 'rgba(6,10,28,0.5)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 210, 78, 860, 556);
    const found = SPECIES.filter((s) => state.log[s.id].count > 0).length;
    text(ctx, 'The Bay Logbook', 248, 116, { size: 30, font: FONT, weight: 'bold', color: '#fff3d0' });
    text(ctx, `${found} of ${SPECIES.length} species`, 800, 116, { size: 17, color: PALETTE.gold, weight: 'bold' });
    text(ctx, '✕', 1050, 111, { size: 20, align: 'center', color: PALETTE.muted });
    SPECIES.forEach((species, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x = 248 + col * 276, y = 146 + row * 116;
      const entry = state.log[species.id];
      rr(ctx, x, y, 260, 104, 12);
      ctx.fillStyle = entry.count ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.025)';
      ctx.fill();
      ctx.strokeStyle = entry.count ? PALETTE.panelEdge : 'rgba(168,216,255,0.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (entry.count) {
        ctx.save();
        ctx.translate(x + 82, y + 38);
        const logScale = Math.max(0.85, 84 / species.len);
        ctx.scale(logScale, logScale);
        drawFish({ species, x: 0, y: 0, dir: 1, phase: t * 5 + i, kg: species.size[1] }, t, true);
        ctx.restore();
        text(ctx, species.name, x + 16, y + 76, { size: 15.5, font: FONT, weight: 'bold' });
        text(ctx, `${species.rarity} · ×${entry.count} · best ${entry.bestKg.toFixed(2)} kg`, x + 16, y + 94, { size: 12.5, color: PALETTE.muted });
      } else {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.filter = 'brightness(0.25)';
        ctx.translate(x + 82, y + 38);
        const ghostScale = Math.max(0.85, 84 / species.len);
        ctx.scale(ghostScale, ghostScale);
        drawFish({ species, x: 0, y: 0, dir: 1, phase: t * 5 + i, kg: species.size[1] }, t, true);
        ctx.restore();
        text(ctx, '???', x + 16, y + 76, { size: 15.5, font: FONT, weight: 'bold', color: PALETTE.muted });
        const spotNames = species.spots.map((id) => SPOTS.find((s) => s.id === id).name).join(' / ');
        text(ctx, `${species.rarity} · ${spotNames}`, x + 16, y + 94, { size: 12.5, color: PALETTE.muted });
      }
    });
    text(ctx, 'L or Esc to close', 640, 612, { size: 14, color: PALETTE.muted, align: 'center' });
  }

  function drawRain(world, t) {
    if (world.state.weather.id !== 'rain') return;
    ctx.strokeStyle = 'rgba(190,220,255,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 97.3 + t * 340) % (W + 60) - 30;
      const y = (i * 61.7 + t * 620) % SURF;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 15);
    }
    ctx.stroke();
  }

  function stepParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age > p.life) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt;
      r.r += dt * 68;
      if (r.age > 1.4) { ripples.splice(i, 1); continue; }
      ctx.globalAlpha = 0.5 * (1 - r.age / 1.4);
      ctx.strokeStyle = '#cfeeff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, SURF + 3, r.r, r.r * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return {
    onEvent,
    draw(world, t, dt) {
      const state = world.state;
      ctx.save();
      if (state.shake > 0) {
        ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake * 0.6);
      }
      drawSky(world, t);
      drawWater(world, t);
      // Fish, deepest first so the shallows overlap them.
      const sorted = [...state.fish].sort((a, b) => a.y - b.y);
      for (const f of sorted) drawFish(f, t, f.state === 'hooked');
      drawPier(world, t);
      const tip = rodTip(state, t);
      drawLine(world, t, tip);
      drawRain(world, t);
      stepParticles(dt);
      ctx.restore();
      // Vignette.
      const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
      vig.addColorStop(0, 'rgba(4,6,20,0)');
      vig.addColorStop(1, 'rgba(4,6,20,0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
      if (state.mode === MODE.TITLE) { drawTitle(world, t); return; }
      drawHud(world, t);
      if (!state.panel) drawBottom(world);
      drawMeters(world, t);
      if (state.mode === MODE.CAUGHT) drawCatchCard(world, t);
      if (state.mode === MODE.OVER) drawOver(world);
      if (state.panel === 'shop') drawShop(world);
      if (state.panel === 'log') drawLog(world, t);
      if (state.paused) {
        ctx.fillStyle = 'rgba(6,10,28,0.45)';
        ctx.fillRect(0, 0, W, H);
        text(ctx, 'PAUSED', W / 2, H / 2 - 16, { size: 44, font: FONT, align: 'center', weight: 'bold' });
        text(ctx, 'P to resume · M sound on/off', W / 2, H / 2 + 26, { size: 16, align: 'center', color: PALETTE.muted });
      }
    },
  };
}
