// The screenshot scenes behind ?shot=cover|fight|catch|log. Each one plays the
// real rules forward from a fresh world with a patient autopilot — charging
// casts, sinking the bait to the fish, striking on the plunge, working the
// tension — so every frame is a moment a short real game genuinely reaches,
// and the same seed always lands the same frame.
import { STEP } from './config.js';
import { MODE } from './world.js';

const IDLE_INPUT = { held: false, pressed: false, depthDir: 0, lean: 0, reelIn: false, aimX: null };

/**
 * One autopilot decision for the current mode. It fishes the deep channel
 * with a glow grub once it can afford one, which is where the lit fish are.
 */
function autopilot(world, plan) {
  const state = world.state;
  const input = { ...IDLE_INPUT };
  switch (state.mode) {
    case MODE.IDLE: {
      // Between casts the pilot fishes like a person learning the bay: it
      // rotates spot and depth, and spends earnings on better bait.
      const legs = [
        { spot: 'channel', depth: 0.55 }, { spot: 'pier', depth: 0.28 },
        { spot: 'kelp', depth: 0.45 }, { spot: 'channel', depth: 0.82 },
        { spot: 'kelp', depth: 0.68 }, { spot: 'pier', depth: 0.9 },
        { spot: 'channel', depth: 0.35 }, { spot: 'kelp', depth: 0.3 },
      ];
      const leg = legs[state.casts % legs.length];
      if (state.spot !== leg.spot) world.setSpot(leg.spot);
      plan.depth = leg.depth;
      for (const bait of ['spoon', 'glow', 'shrimp']) {
        if (!state.ownedBaits[bait]) world.buyBait(bait);
      }
      if (state.ownedBaits.glow && leg.depth > 0.6) state.bait = 'glow';
      else if (state.ownedBaits.spoon && leg.depth <= 0.6) state.bait = 'spoon';
      input.pressed = true;
      input.held = true;
      plan.chargeUntil = state.time + 0.78;
      break;
    }
    case MODE.CHARGING:
      input.held = state.time < plan.chargeUntil;
      break;
    case MODE.WAITING: {
      // Sink toward the depth the interesting fish cruise at, jig now and then.
      const target = plan.depth;
      const depth = state.baitPos.depth;
      input.depthDir = depth < target - 0.03 ? 1 : depth > target + 0.03 ? -1 : 0;
      plan.jigTimer -= STEP;
      if (plan.jigTimer <= 0 && !state.nibble) {
        input.pressed = true;
        plan.jigTimer = 2.6;
      }
      break;
    }
    case MODE.BITE:
      input.pressed = true;
      break;
    case MODE.FIGHT: {
      const fight = state.fight;
      // Reel in the sweet zone, ease at the red, lean against the run.
      input.held = fight.tension < 0.72 && fight.phase !== 'run'
        ? true
        : fight.tension < 0.45;
      input.lean = fight.phase === 'rest' ? 0 : -fight.dir;
      break;
    }
    case MODE.CAUGHT:
      input.pressed = true;
      break;
    default:
      break;
  }
  return input;
}

function play(world, seconds, plan, stopWhen = null) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    world.step(STEP, autopilot(world, plan));
    world.drainEvents();
    if (stopWhen && stopWhen(world.state)) return true;
  }
  return false;
}

/**
 * Stage the named scene on a fresh world. cover: the title over a live bay
 * with a cast already out. fight: mid-fight, line tight. catch: the catch
 * card of a real landed fish. log: the logbook after a night's honest work,
 * with the shop's glow grub already bought along the way.
 */
export function stageShot(name, world) {
  const plan = { started: false, chargeUntil: 0, jigTimer: 1.2, depth: 0.62 };
  if (name === 'cover') {
    // A few seconds of title-screen bay, fish cruising under the lantern.
    for (let i = 0; i < 4 / STEP; i++) world.step(STEP, IDLE_INPUT);
    return;
  }
  world.startNight();
  if (name === 'fight') {
    plan.depth = 0.55;
    play(world, 240, plan, (s) => s.mode === MODE.FIGHT && s.fight.time > 2.2 && s.fight.tension > 0.4);
    return;
  }
  if (name === 'catch') {
    plan.depth = 0.5;
    play(world, 300, plan, (s) => s.mode === MODE.CAUGHT
      && ((s.lastCatch && s.lastCatch.species.rarity !== 'Common') || s.caught >= 5));
    return;
  }
  // log: fish until the logbook has a few entries, then open it.
  plan.depth = 0.45;
  play(world, 420, plan, (s) => s.caught >= 7 && s.mode === MODE.IDLE);
  if (world.state.mode === MODE.CAUGHT) world.step(STEP, { ...IDLE_INPUT, pressed: true });
  world.state.panel = 'log';
}
