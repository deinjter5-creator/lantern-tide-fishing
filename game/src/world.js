// The night itself: cast, wait, read the bite, fight the fish, sell the catch.
// Pure simulation on a fixed step with a seeded generator — no canvas, no DOM —
// so the screenshot scenes can play real games forward with an autopilot and
// the same seed always lands the same fish.
import { ANGLER, BAITS, FIELD, FIGHT, GEAR, NIGHT, SPECIES, SPOTS, WEATHER } from './config.js';
import { makeRng } from './random.js';

export const MODE = {
  TITLE: 'title', IDLE: 'idle', CHARGING: 'charging', CASTING: 'casting',
  WAITING: 'waiting', BITE: 'bite', FIGHT: 'fight', CAUGHT: 'caught', OVER: 'over',
};

const RARITY_WEIGHT = { Common: 100, Uncommon: 42, Rare: 15, Epic: 5, Legendary: 1.6 };
const WATER_TOP = FIELD.surfaceY + 14;
const WATER_BOT = FIELD.bedY - 16;
export const depthToY = (d) => WATER_TOP + d * (WATER_BOT - WATER_TOP);
export const yToDepth = (y) => Math.min(1, Math.max(0, (y - WATER_TOP) / (WATER_BOT - WATER_TOP)));

export function createWorld(seed) {
  const rng = makeRng(seed);
  const state = {
    mode: MODE.TITLE,
    time: 0,               // seconds of night elapsed
    night: 1,
    coins: 40,             // the purse; gear and baits are bought from it
    nightCoins: 0,         // what tonight has earned, against the target
    casts: 0, hooked: 0, caught: 0, lost: 0,
    bestCatch: null,       // {name, kg, coins}
    spot: 'pier',
    bait: 'worm',
    ownedBaits: { worm: true },
    gear: { rod: 0, line: 0, lantern: 0 },
    log: {},               // species id -> {count, bestKg}
    weather: WEATHER[0],
    weatherTimer: 55,
    panel: null,           // 'log' | 'shop' | null
    paused: false,
    muted: false,
    toast: null,           // {text, until}
    lastCatch: null,
    power: 0,
    aim: 0.55,             // where the cast marker sits, 0 near .. 1 far
    baitPos: null,         // {x, y, vx, vy, depth, targetDepth, jig}
    fish: [],
    fight: null,
    biteTimer: 0,
    nibble: null,          // {fish, left, timer}
    attractTimer: 0,
    events: [],
    shake: 0,
  };
  for (const s of SPECIES) state.log[s.id] = { count: 0, bestKg: 0 };

  const emit = (type, data = {}) => state.events.push({ type, ...data });
  const toast = (text, seconds = 2.6) => { state.toast = { text, until: state.time + seconds }; };
  const nightFrac = () => Math.min(1, state.time / NIGHT.seconds);
  const phase = () => NIGHT.phases.find((p) => nightFrac() <= p.until) ?? NIGHT.phases.at(-1);

  // ---- fish population -------------------------------------------------
  function speciesWeight(s) {
    const f = nightFrac();
    if (f < s.hours[0] || f > s.hours[1]) return 0;
    let w = RARITY_WEIGHT[s.rarity];
    w *= s.spots.includes(state.spot) ? 2.6 : 0.45;
    if (s.bait.includes(state.bait)) w *= 1.5;
    if (s.rarity !== 'Common') w *= 1 + state.gear.lantern * 0.45;
    if (state.weather.id === 'rain' && s.depth < 0.4) w *= 1.7;
    return w;
  }

  function spawnFish(anywhere = false) {
    let total = 0;
    const weights = SPECIES.map((s) => { const w = speciesWeight(s); total += w; return w; });
    let roll = rng.next() * total;
    let species = SPECIES[0];
    for (let i = 0; i < SPECIES.length; i++) { roll -= weights[i]; if (roll <= 0) { species = SPECIES[i]; break; } }
    const dir = rng.chance(0.5) ? 1 : -1;
    const depth = Math.min(0.97, Math.max(0.04, species.depth + rng.bell() * species.spread));
    return {
      species, dir,
      x: anywhere ? rng.range(360, 1240) : (dir > 0 ? 330 : 1260),
      y: depthToY(depth),
      homeDepth: depth,
      speed: rng.range(16, 34) * (species.fight === 'dash' ? 1.7 : 1),
      phase: rng.range(0, Math.PI * 2),
      state: 'cruise', // cruise | approach | circle | hooked | flee
      circleT: 0, fleeT: 0, kg: 0,
    };
  }

  for (let i = 0; i < 13; i++) state.fish.push(spawnFish(true));

  // ---- casting ----------------------------------------------------------
  function beginCharge() {
    state.mode = MODE.CHARGING;
    state.power = 0;
    emit('charge');
  }

  function releaseCast() {
    const rod = state.gear.rod;
    const reach = 430 + state.power * (430 + rod * 65);
    const targetX = Math.min(1235, ANGLER.tipX + reach * (0.55 + state.aim * 0.55));
    const vy = -330 - state.power * 190;
    // Solve the arc's flight time to the surface so the bait lands on target.
    const fall = FIELD.surfaceY + 6 - ANGLER.tipY;
    const flight = (-vy + Math.sqrt(vy * vy + 2 * 620 * fall)) / 620;
    state.baitPos = {
      x: ANGLER.tipX, y: ANGLER.tipY,
      vx: (targetX - ANGLER.tipX) / flight, vy,
      depth: 0, targetDepth: 0.3, jig: 0, splashed: false,
    };
    state.mode = MODE.CASTING;
    state.casts++;
    emit('cast', { power: state.power });
  }

  function reelIn() {
    state.baitPos = null;
    state.nibble = null;
    state.mode = MODE.IDLE;
    for (const f of state.fish) if (f.state === 'approach' || f.state === 'circle') f.state = 'cruise';
  }

  // ---- the bite ----------------------------------------------------------
  function attraction(f) {
    const s = f.species;
    const baitDepth = state.baitPos ? state.baitPos.depth : 0;
    const depthFit = Math.max(0, 1 - Math.abs(s.depth - baitDepth) / 0.42);
    if (depthFit <= 0) return 0;
    let score = depthFit * depthFit;
    score *= s.bait.includes(state.bait) ? 1.9 : 0.4;
    score *= s.spots.includes(state.spot) ? 1.35 : 0.65;
    score *= 1 + state.gear.lantern * 0.3;
    score *= state.weather.bite;
    if (state.baitPos.jig > 0) score *= state.bait === 'spoon' ? 2.4 : 1.45;
    if (s.rarity === 'Legendary' && state.bait !== 'glow') return 0;
    return score;
  }

  function startNibble(f) {
    f.state = 'circle';
    state.nibble = { fish: f, left: rng.int(1, 3), timer: rng.range(0.7, 1.4) };
  }

  function startBite(f) {
    state.mode = MODE.BITE;
    state.biteTimer = 0.62 + state.gear.rod * 0.09 + rng.range(0, 0.25);
    state.nibble = { fish: f, left: 0, timer: 0 };
    emit('bite', { x: state.baitPos.x, y: FIELD.surfaceY });
  }

  function scare(f, why) {
    f.state = 'flee';
    f.fleeT = 2.2;
    f.dir = f.x < state.baitPos.x ? -1 : 1;
    state.nibble = null;
    state.mode = MODE.WAITING;
    state.attractTimer = 1.6;
    toast(why);
    emit('scare', { x: f.x, y: f.y });
  }

  function hookFish(f) {
    const s = f.species;
    f.state = 'hooked';
    f.kg = Math.max(s.size[0], s.size[0] + (s.size[1] - s.size[0]) * (0.5 + rng.bell() * 0.5));
    const dist = Math.min(1, Math.max(0.3, (state.baitPos.x - ANGLER.tipX) / 820));
    state.fight = {
      fish: f, dist, tension: 0.45, stamina: 1,
      pattern: s.fight, phaseT: rng.range(0.8, 1.6), phase: 'run',
      dir: 1, depth: yToDepth(f.y), redTime: 0, slackTime: 0, time: 0, clean: true,
    };
    state.mode = MODE.FIGHT;
    state.nibble = null;
    state.hooked++;
    emit('hook', { x: f.x, y: f.y, name: s.name });
    toast(`${s.name} on! Ease off when it runs — reel when it rests.`, 3);
  }

  function endFight(kind) {
    const fight = state.fight;
    const f = fight.fish;
    if (kind === 'caught') {
      const s = f.species;
      const quality = fight.clean ? 1.25 : 1;
      const coins = Math.max(2, Math.round(f.kg * s.value * 0.6 * quality));
      const isNew = state.log[s.id].count === 0;
      state.log[s.id].count++;
      state.log[s.id].bestKg = Math.max(state.log[s.id].bestKg, f.kg);
      state.coins += coins;
      state.nightCoins += coins;
      state.caught++;
      state.lastCatch = { species: s, kg: f.kg, coins, isNew, clean: fight.clean };
      if (!state.bestCatch || coins > state.bestCatch.coins) {
        state.bestCatch = { name: s.name, kg: f.kg, coins };
      }
      state.mode = MODE.CAUGHT;
      emit('catch', { x: ANGLER.x + 90, y: FIELD.surfaceY - 60, coins, rarity: s.rarity });
      state.fish = state.fish.filter((x) => x !== f);
    } else {
      state.lost++;
      f.state = 'flee';
      f.fleeT = 3;
      f.dir = 1;
      state.mode = MODE.IDLE;
      toast(kind === 'snap'
        ? 'The line sang, then snapped. Ease off at the red.'
        : 'Slack line — the hook slipped free. Keep some tension on.');
      emit(kind, { x: f.x, y: f.y });
    }
    state.baitPos = null;
    state.nibble = null;
    state.fight = null;
  }

  // ---- fight patterns -----------------------------------------------------
  function fightPull(fight, dt) {
    fight.phaseT -= dt;
    if (fight.phaseT <= 0) {
      const tired = 1 - fight.stamina;
      switch (fight.pattern) {
        case 'flutter':
          fight.phase = fight.phase === 'run' ? 'rest' : 'run';
          fight.phaseT = rng.range(0.35, 0.8);
          break;
        case 'dash':
          fight.phase = fight.phase === 'run' ? 'rest' : 'run';
          fight.phaseT = fight.phase === 'run' ? rng.range(0.7, 1.2) : rng.range(0.9, 1.6) + tired;
          if (fight.phase === 'run') fight.dir = rng.chance(0.6) ? 1 : -1;
          break;
        case 'surge':
          fight.phase = fight.phase === 'run' ? 'rest' : 'run';
          fight.phaseT = fight.phase === 'run' ? rng.range(1.4, 2.2) : rng.range(1.0, 1.8) + tired;
          break;
        case 'sulk':
          fight.phase = fight.phase === 'dive' ? 'rest' : 'dive';
          fight.phaseT = fight.phase === 'dive' ? rng.range(1.6, 2.6) : rng.range(1.2, 2.0) + tired;
          break;
        case 'zigzag':
          fight.phase = 'run';
          fight.dir = -fight.dir;
          fight.phaseT = rng.range(0.55, 0.95);
          break;
        case 'leviathan':
          fight.phase = fight.phase === 'run' ? (rng.chance(0.5) ? 'dive' : 'rest') : 'run';
          fight.phaseT = rng.range(1.2, 2.0);
          if (fight.phase === 'run') fight.dir = rng.chance(0.7) ? 1 : -1;
          break;
        default:
          fight.phase = 'rest'; fight.phaseT = 1;
      }
      if (fight.phase === 'run' || fight.phase === 'dive') emit('run', {});
    }
    const strength = fight.fish.species.strength * (0.45 + fight.stamina * 0.55);
    if (fight.phase === 'run') return strength;
    if (fight.phase === 'dive') return strength * 0.8;
    return strength * 0.18;
  }

  function stepFight(dt, input) {
    const fight = state.fight;
    const f = fight.fish;
    fight.time += dt;
    const pull = fightPull(fight, dt);
    const lineBonus = state.gear.line * 0.16;
    const leanHelp = input.lean !== 0 && fight.phase !== 'rest'
      ? (input.lean === -fight.dir ? 0.55 : 1.35) : 1;

    if (input.held) {
      // Reeling: gain line, but tension climbs with the fish's pull.
      const gain = FIGHT.reelRate * (1 + state.gear.rod * 0.22) * (1.15 - pull * 0.55);
      fight.dist -= Math.max(0.008, gain) * dt;
      fight.tension += (FIGHT.tensionRise * pull * leanHelp - 0.12) * dt / (1 + lineBonus);
    } else {
      fight.tension -= FIGHT.tensionFall * dt;
      if (fight.phase === 'run') fight.dist += FIGHT.runRate * pull * dt;
      if (fight.phase === 'dive') fight.dist += FIGHT.runRate * 0.5 * pull * dt;
    }
    fight.tension = Math.min(1.05, Math.max(0, fight.tension));
    if (fight.tension > 0.88) fight.clean = false;

    // Honest pressure tires the fish; the red zone and slack end the fight.
    if (fight.tension > 0.32 && fight.tension < 0.9) {
      fight.stamina = Math.max(0, fight.stamina - FIGHT.staminaDrain * dt * (input.held ? 1.5 : 0.7));
    }
    fight.redTime = fight.tension >= 0.99 ? fight.redTime + dt : 0;
    fight.slackTime = fight.tension <= 0.03 && fight.phase === 'run' && fight.time > 1.2
      ? fight.slackTime + dt : 0;
    state.shake = fight.tension > 0.85 ? (fight.tension - 0.85) * 22 : 0;

    // Where the fish is: out along the line, at its fighting depth.
    const targetDepth = fight.phase === 'dive'
      ? Math.min(0.96, f.species.depth + 0.25)
      : Math.max(0.05, f.species.depth - (1 - fight.dist) * 0.35);
    fight.depth += (targetDepth - fight.depth) * Math.min(1, dt * 1.6);
    f.x = ANGLER.tipX + 90 + fight.dist * 760 + Math.sin(fight.time * 2.1) * 14 * fight.dir;
    f.y = depthToY(fight.depth) + Math.sin(fight.time * 5) * 5;
    f.dir = fight.phase === 'rest' ? -1 : fight.dir;
    if (fight.dist < 0.16) f.y += (FIELD.surfaceY - 26 - f.y) * Math.min(1, dt * 3);

    if (fight.redTime > FIGHT.snapAfter + lineBonus) return endFight('snap');
    if (fight.slackTime > FIGHT.slackAfter) return endFight('slip');
    if (fight.dist <= 0.015) return endFight('caught');
  }

  // ---- ambient fish --------------------------------------------------------
  function stepFish(dt) {
    for (const f of state.fish) {
      f.phase += dt * (f.state === 'hooked' ? 14 : 5);
      if (f.state === 'hooked') continue;
      if (f.state === 'flee') {
        f.fleeT -= dt;
        f.x += f.dir * 190 * dt;
        f.y += (depthToY(f.homeDepth) - f.y) * dt;
        if (f.fleeT <= 0) f.state = 'cruise';
        continue;
      }
      if (f.state === 'approach' || f.state === 'circle') {
        if (!state.baitPos || state.mode === MODE.FIGHT) { f.state = 'cruise'; continue; }
        const tx = state.baitPos.x + Math.sin(state.time * 1.7 + f.phase) * 46;
        const ty = state.baitPos.y + Math.cos(state.time * 2.3 + f.phase) * 16;
        const dx = tx - f.x, dy = ty - f.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = f.state === 'approach' ? 130 : 48;
        f.x += (dx / d) * Math.min(d, speed * dt);
        f.y += (dy / d) * Math.min(d, speed * dt);
        f.dir = dx >= 0 ? 1 : -1;
        if (f.state === 'approach' && d < 58) startNibble(f);
        continue;
      }
      f.x += f.dir * f.speed * dt;
      const homeY = depthToY(f.homeDepth) + Math.sin(state.time * 0.6 + f.phase) * 12;
      f.y += (homeY - f.y) * Math.min(1, dt * 0.8);
      if (f.x > 1270) f.dir = -1;
      if (f.x < 345) f.dir = 1;
    }
    // Keep the bay stocked; hooked and fleeing fish leave the count.
    const cruising = state.fish.filter((f) => f.state === 'cruise').length;
    if (cruising < 11 && rng.chance(dt * 0.5)) state.fish.push(spawnFish());
    state.fish = state.fish.filter((f) => f.x > 250 && f.x < 1340);
  }

  // ---- main step -------------------------------------------------------------
  function step(dt, input) {
    if (state.paused || state.panel) { stepFish(dt * 0.35); return; }
    if (state.mode === MODE.TITLE || state.mode === MODE.OVER) { stepFish(dt); return; }

    state.time += dt;
    if (state.time >= NIGHT.seconds && state.mode !== MODE.FIGHT && state.mode !== MODE.CAUGHT) {
      state.mode = MODE.OVER;
      emit('dawn', {});
      return;
    }
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weatherTimer = rng.range(55, 95);
      const next = rng.pick(WEATHER);
      if (next.id !== state.weather.id) {
        state.weather = next;
        toast(`${next.name}. ${next.blurb}`);
        emit('weather', { id: next.id });
      }
    }
    stepFish(dt);

    switch (state.mode) {
      case MODE.IDLE:
        if (input.pressed) beginCharge();
        break;
      case MODE.CHARGING:
        state.power = Math.min(1, state.power + dt / 1.05);
        if (!input.held) releaseCast();
        break;
      case MODE.CASTING: {
        const b = state.baitPos;
        b.vy += 620 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y >= FIELD.surfaceY + 6) {
          b.y = FIELD.surfaceY + 8;
          b.depth = 0.02;
          state.mode = MODE.WAITING;
          state.attractTimer = 0.8;
          emit('splash', { x: b.x, y: FIELD.surfaceY });
        }
        break;
      }
      case MODE.WAITING: {
        const b = state.baitPos;
        b.targetDepth = Math.min(0.97, Math.max(0.03, b.targetDepth + input.depthDir * dt * 0.34));
        b.depth += (b.targetDepth - b.depth) * Math.min(1, dt * 1.8);
        b.y = depthToY(b.depth);
        b.x += state.weather.drift * dt + input.lean * 26 * dt;
        b.x = Math.min(1245, Math.max(360, b.x));
        b.jig = Math.max(0, b.jig - dt);
        if (input.pressed) {
          if (state.nibble) scare(state.nibble.fish, 'Too soon — it felt the twitch and bolted.');
          else { b.jig = 1.1; emit('jig', { x: b.x, y: b.y }); }
        }
        if (input.reelIn) { reelIn(); break; }
        const interested = state.fish.some((f) => f.state === 'approach' || f.state === 'circle');
        if (!state.nibble && !interested) {
          state.attractTimer -= dt;
          if (state.attractTimer <= 0) {
            state.attractTimer = 0.45;
            let best = null, bestScore = 0;
            for (const f of state.fish) {
              if (f.state !== 'cruise') continue;
              const score = attraction(f) * rng.range(0.4, 1.3);
              if (score > bestScore) { bestScore = score; best = f; }
            }
            if (best && rng.chance(Math.min(0.9, bestScore * 0.75))) best.state = 'approach';
          }
        } else if (state.nibble) {
          const n = state.nibble;
          n.timer -= dt;
          if (n.timer <= 0) {
            if (n.left > 0) {
              n.left--;
              n.timer = rng.range(0.65, 1.3);
              emit('nibble', { x: b.x, y: FIELD.surfaceY });
            } else startBite(n.fish);
          }
        }
        break;
      }
      case MODE.BITE:
        state.biteTimer -= dt;
        if (input.pressed) hookFish(state.nibble.fish);
        else if (state.biteTimer <= 0) scare(state.nibble.fish, 'It took the bait and left. Strike on the splash!');
        break;
      case MODE.FIGHT:
        stepFight(dt, input);
        break;
      case MODE.CAUGHT:
        if (input.pressed) {
          state.mode = state.time >= NIGHT.seconds ? MODE.OVER : MODE.IDLE;
          state.lastCatch = null;
        }
        break;
      default:
        break;
    }
  }

  // ---- player choices ---------------------------------------------------------
  const api = {
    state, step, phase, nightFrac,
    startNight() {
      state.mode = MODE.IDLE;
      state.time = 0;
      state.nightCoins = 0;
      state.casts = 0; state.hooked = 0; state.caught = 0; state.lost = 0;
      state.bestCatch = null;
      state.panel = null;
      toast(`Night ${state.night}. Earn ${NIGHT.targetCoins} coins before dawn.`, 4);
      emit('start', {});
    },
    nextNight() { state.night++; api.startNight(); },
    setSpot(id) {
      if (state.mode !== MODE.IDLE && state.mode !== MODE.TITLE) return false;
      state.spot = id;
      // The bay restocks for the new water.
      state.fish = state.fish.filter((f) => f.state === 'hooked');
      for (let i = 0; i < 13; i++) state.fish.push(spawnFish(true));
      const spot = SPOTS.find((s) => s.id === id);
      toast(`${spot.name}. ${spot.blurb}`);
      emit('spot', { id });
      return true;
    },
    cycleBait(dir = 1) {
      const owned = BAITS.filter((b) => state.ownedBaits[b.id]);
      const i = owned.findIndex((b) => b.id === state.bait);
      state.bait = owned[(i + dir + owned.length) % owned.length].id;
      toast(`Bait: ${BAITS.find((b) => b.id === state.bait).name}`);
      emit('bait', { id: state.bait });
    },
    buyBait(id) {
      const bait = BAITS.find((b) => b.id === id);
      if (!bait || state.ownedBaits[id] || state.coins < bait.price) return false;
      state.coins -= bait.price;
      state.ownedBaits[id] = true;
      state.bait = id;
      emit('buy', {});
      return true;
    },
    buyGear(trackId) {
      const track = GEAR.find((g) => g.id === trackId);
      const level = state.gear[trackId];
      const next = track.levels[level + 1];
      if (!next || state.coins < next.price) return false;
      state.coins -= next.price;
      state.gear[trackId]++;
      emit('buy', {});
      return true;
    },
    togglePanel(name) {
      if (state.mode === MODE.FIGHT || state.mode === MODE.BITE) return;
      state.panel = state.panel === name ? null : name;
      emit('panel', { name: state.panel });
    },
    drainEvents() { const e = state.events; state.events = []; return e; },
  };
  return api;
}
