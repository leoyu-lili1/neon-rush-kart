// Boot and the one loop: the title screen, the countdown, the race and the
// results. Keyboard and mouse are routed here; the race itself ticks in
// race.js, and the renderer paints what is there.
//
// ?shot=start|race|finish|results (with &seed=N) stages that scene instead
// of running the loop, paints it until the camera settles and sets
// window.__shotReady. window.__kart exposes the live state for testing.

import { BEST_KEY, VIEW_H, VIEW_W } from './config.js';
import { createAudio } from './audio.js';
import { createInput, playerDrive } from './input.js';
import { createRenderer } from './render.js';
import { stepRace } from './race.js';
import { stagedState, shotFromUrl } from './shots.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, createState, playerKart, resetRace, startRace } from './state.js';

const params = new URLSearchParams(window.location.search);
const shot = shotFromUrl();
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const status = document.getElementById('status');

const state = shot ? stagedState(shot, seed) : createState();
state.seed = seed;
state.rngState = seed || 1;
const renderer = createRenderer(canvas, state.track);
const audio = createAudio();
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.round(value * 1000)));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

state.best = readBest() / 1000;

/** The debug hook the playtest reads: live state, screen and lap. */
window.__kart = { state, shot };

function announce(text) {
  if (status) status.textContent = text;
}

function beginRace() {
  audio.unlock();
  audio.count(false);
  startRace(state);
  announce('Race started. Three laps around Starlight Loop.');
}

function backToTitle() {
  audio.engineOff();
  resetRace(state);
  state.best = readBest() / 1000;
  announce('Neon Rush Kart. Press Enter to race.');
}

function onFinish() {
  const player = playerKart(state);
  if (player.finishTime && (state.best === 0 || player.finishTime < state.best)) {
    state.best = player.finishTime;
    saveBest(player.finishTime);
  }
  announce(`Finished ${player.place === 1 ? 'first' : `in place ${player.place}`}. Press R to race again.`);
}

if (shot) {
  // Staged frame: paint until the camera settles on the player, then flag
  // readiness for the screenshot taker. No loop runs, the clock is frozen.
  for (let i = 0; i < 60; i += 1) renderer.render(state);
  window.__shotReady = true;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;

    if (input.pressedOnce('KeyM')) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
    }
    if (input.pressedOnce('KeyR') && state.screen !== SCREEN_TITLE) {
      backToTitle();
    }

    const clicks = input.drainClicks();
    const clicked = clicks.length > 0;
    if (clicked) audio.unlock();

    if (state.screen === SCREEN_TITLE) {
      state.time += dt;
      if (clicked || input.pressedOnce('Enter')) beginRace();
    } else if (state.screen === SCREEN_COUNTDOWN || state.screen === SCREEN_RACE) {
      const drive = playerDrive(input);
      const event = stepRace(state, drive, dt, audio);
      const player = playerKart(state);
      audio.engine(player.speed, player.boostTimer > 0);
      if (event === 'finish') onFinish();
    } else if (state.screen === SCREEN_RESULTS) {
      state.time += dt;
      audio.engineOff();
      if (clicked || input.pressedOnce('Enter') || input.pressedOnce('KeyR')) backToTitle();
    }

    renderer.render(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
