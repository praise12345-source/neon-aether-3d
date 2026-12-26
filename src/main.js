import * as THREE from 'three';
import { SoundEngine } from './audio.js';
import { CyberWorld } from './world.js';
import { PlayerShip } from './ship.js';
import { EntityManager } from './entities.js';

const HIGH_SCORE_KEY = 'neon_aether_high_score_v1';

const ui = {
  container: document.getElementById('game-container'),
  hud: document.getElementById('hud'),
  score: document.getElementById('hud-score'),
  combo: document.getElementById('hud-combo'),
  sector: document.getElementById('hud-sector'),
  shieldText: document.getElementById('hud-shield-text'),
  shieldFill: document.getElementById('hud-shield-fill'),
  boostText: document.getElementById('hud-boost-text'),
  boostFill: document.getElementById('hud-boost-fill'),
  speed: document.getElementById('hud-speed'),
  sectorBanner: document.getElementById('sector-banner'),
  damageFlash: document.getElementById('damage-flash'),
  startScreen: document.getElementById('screen-start'),
  startHighScore: document.getElementById('start-highscore'),
  pauseScreen: document.getElementById('screen-pause'),
  overScreen: document.getElementById('screen-gameover'),
  overScore: document.getElementById('over-score'),
  overBest: document.getElementById('over-best'),
  overDistance: document.getElementById('over-distance'),
  overKills: document.getElementById('over-kills'),
  overNewRecord: document.getElementById('over-new-record'),
  btnStart: document.getElementById('btn-start'),
  btnResume: document.getElementById('btn-resume'),
  btnRestartPause: document.getElementById('btn-restart-pause'),
  btnRetry: document.getElementById('btn-retry'),
  btnMute: document.getElementById('btn-mute'),
  btnPause: document.getElementById('btn-pause')
};

// Three.js core setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 240);
camera.position.set(0, 5.4, 8.2);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
ui.container.appendChild(renderer.domElement);

const sound = new SoundEngine();
const world = new CyberWorld(scene);
const ship = new PlayerShip(scene);
const entities = new EntityManager(scene);

// Game state
const state = {
  mode: 'start', // 'start' | 'playing' | 'paused' | 'gameover'
  score: 0,
  highScore: Number(localStorage.getItem(HIGH_SCORE_KEY) || 0),
  distance: 0,
  kills: 0,
  combo: 1,
  comboTimer: 0,
  sector: 1,
  shields: 3,
  maxShields: 3,
  boost: 100,
  fireCooldown: 0,
  shake: 0,
  elapsed: 0
};

ui.startHighScore.textContent = state.highScore.toLocaleString();

// Input state
const keys = new Set();
let mouseFire = false;
let mouseBoost = false;

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if ((e.code === 'KeyP' || e.code === 'Escape') && (state.mode === 'playing' || state.mode === 'paused')) {
    togglePause();
  }
  if (e.code === 'KeyM') {
    toggleMute();
  }
  if (e.code === 'Enter' && state.mode === 'start') {
    startGame();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('mousedown', (e) => {
  if (state.mode !== 'playing') return;
  if (e.target.closest('button')) return;
  if (e.button === 0) mouseFire = true;
  if (e.button === 2) mouseBoost = true;
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseFire = false;
  if (e.button === 2) mouseBoost = false;
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// UI Button bindings
ui.btnStart.addEventListener('click', startGame);
ui.btnRetry.addEventListener('click', startGame);
ui.btnResume.addEventListener('click', togglePause);
ui.btnRestartPause.addEventListener('click', startGame);
ui.btnPause.addEventListener('click', togglePause);
ui.btnMute.addEventListener('click', toggleMute);

function toggleMute() {
  sound.init();
  const next = !sound.muted;
  sound.setMuted(next);
  ui.btnMute.textContent = next ? '🔇' : '🔊';
}

function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    ui.pauseScreen.classList.remove('hidden');
    sound.updateEngine(false, 0, false);
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    ui.pauseScreen.classList.add('hidden');
  }
}

function startGame() {
  sound.init();
  state.mode = 'playing';
  state.score = 0;
  state.distance = 0;
  state.kills = 0;
  state.combo = 1;
  state.comboTimer = 0;
  state.sector = 1;
  state.shields = state.maxShields;
  state.boost = 100;
  state.fireCooldown = 0;
  state.shake = 0;

  ship.reset();
  entities.reset();

  ui.startScreen.classList.add('hidden');
  ui.pauseScreen.classList.add('hidden');
  ui.overScreen.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  updateHUD(42);
}

function triggerGameOver() {
  state.mode = 'gameover';
  sound.updateEngine(false, 0, false);
  sound.playExplosion();

  const finalScore = Math.floor(state.score);
  const isNewRecord = finalScore > state.highScore;
  if (isNewRecord) {
    state.highScore = finalScore;
    localStorage.setItem(HIGH_SCORE_KEY, String(state.highScore));
  }

  ui.hud.classList.add('hidden');
  ui.overScreen.classList.remove('hidden');
  ui.overScore.textContent = finalScore.toLocaleString();
  ui.overBest.textContent = state.highScore.toLocaleString();
  ui.overDistance.textContent = `${Math.floor(state.distance).toLocaleString()} m`;
  ui.overKills.textContent = String(state.kills);
  ui.overNewRecord.classList.toggle('hidden', !isNewRecord);
}

function showSectorBanner(sector) {
  ui.sectorBanner.textContent = `SECTOR ${String(sector).padStart(2, '0')} // VELOCITY UP`;
  ui.sectorBanner.classList.remove('hidden');
  setTimeout(() => ui.sectorBanner.classList.add('hidden'), 2200);
}

function flashDamage() {
  ui.damageFlash.classList.add('active');
  setTimeout(() => ui.damageFlash.classList.remove('active'), 200);
}

function updateHUD(worldSpeed) {
  ui.score.textContent = Math.floor(state.score).toLocaleString();
  ui.combo.textContent = `x${state.combo}`;
  ui.sector.textContent = String(state.sector).padStart(2, '0');
  ui.shieldText.textContent = `${state.shields} / ${state.maxShields}`;
  ui.shieldFill.style.width = `${(state.shields / state.maxShields) * 100}%`;
  ui.boostText.textContent = `${Math.round(state.boost)}%`;
  ui.boostFill.style.width = `${state.boost}%`;
  ui.speed.innerHTML = `${Math.round(worldSpeed * 3.4)} <small>KM/H</small>`;
}

let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.elapsed += dt;

  if (state.mode === 'start' || state.mode === 'gameover') {
    // Cinematic idle cruise
    world.update(dt, 24, state.elapsed);
    ship.update(dt, Math.sin(state.elapsed * 0.9) * 0.35, Math.cos(state.elapsed * 1.1) * 0.2, false, state.elapsed);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, ship.position.x * 0.45, 0.05);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, ship.position.y + 2.2, 0.05);
    camera.lookAt(ship.position.x * 0.5, ship.position.y, -24);
    renderer.render(scene, camera);
    return;
  }

  if (state.mode === 'paused') {
    renderer.render(scene, camera);
    return;
  }

  // Active gameplay input
  let inputX = 0;
  let inputY = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) inputX -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) inputX += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) inputY += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) inputY -= 1;

  const wantsBoost = keys.has('ShiftLeft') || keys.has('ShiftRight') || mouseBoost;
  const boosting = wantsBoost && state.boost > 2;
  if (boosting) {
    state.boost = Math.max(0, state.boost - 34 * dt);
  } else {
    state.boost = Math.min(100, state.boost + 11 * dt);
  }

  // Speed & sector progression
  const baseSpeed = 42 + (state.sector - 1) * 7;
  const worldSpeed = boosting ? baseSpeed * 1.65 : baseSpeed;

  state.distance += worldSpeed * dt * 0.6;
  state.score += worldSpeed * dt * 0.35 * state.combo;

  const nextSector = Math.floor(state.distance / 450) + 1;
  if (nextSector > state.sector) {
    state.sector = nextSector;
    sound.playSectorUp();
    showSectorBanner(state.sector);
  }

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 1;
    }
  }

  // Firing plasma bolts
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  const wantsFire = keys.has('Space') || mouseFire;
  if (wantsFire && state.fireCooldown <= 0) {
    for (const muzzlePos of ship.getMuzzleWorldPositions()) {
      entities.spawnBullet(muzzlePos);
    }
    sound.playLaser();
    state.fireCooldown = boosting ? 0.12 : 0.17;
  }

  // Update world, ship, and entities
  world.update(dt, worldSpeed, state.elapsed);
  ship.update(dt, inputX, inputY, boosting, state.elapsed);

  entities.update(
    dt,
    worldSpeed,
    state.sector,
    ship.position,
    boosting,
    state.shields < state.maxShields,
    {
      onRingCollected: () => {
        sound.playRing();
        state.combo = Math.min(8, state.combo + 1);
        state.comboTimer = 4.5;
        state.score += 150 * state.combo;
        state.boost = Math.min(100, state.boost + 18);
      },
      onShieldCollected: () => {
        sound.playRing();
        state.shields = Math.min(state.maxShields, state.shields + 1);
        state.score += 200;
      },
      onDroneDestroyed: () => {
        sound.playExplosion();
        state.kills += 1;
        state.combo = Math.min(8, state.combo + 1);
        state.comboTimer = 4.5;
        state.score += 250 * state.combo;
      },
      onPlayerHit: () => {
        if (ship.invulnerableTimer > 0) return;
        sound.playHit();
        flashDamage();
        state.shields -= 1;
        state.combo = 1;
        state.shake = 0.55;
        ship.invulnerableTimer = 1.6;
        if (state.shields <= 0) {
          triggerGameOver();
        }
      }
    }
  );

  // Dynamic chase camera with boost FOV and hit shake
  const targetFov = boosting ? 82 : 68;
  camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-8 * dt));
  camera.updateProjectionMatrix();

  state.shake = Math.max(0, state.shake - dt * 1.8);
  const shakeX = (Math.random() - 0.5) * state.shake;
  const shakeY = (Math.random() - 0.5) * state.shake;

  camera.position.x = THREE.MathUtils.lerp(camera.position.x, ship.position.x * 0.62, 1 - Math.exp(-9 * dt)) + shakeX;
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, ship.position.y + 2.1, 1 - Math.exp(-9 * dt)) + shakeY;
  camera.position.z = 8.2;
  camera.lookAt(ship.position.x * 0.72, ship.position.y + 0.35, -24);

  sound.updateEngine(true, Math.min(1, (worldSpeed - 40) / 55), boosting);
  updateHUD(worldSpeed);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
