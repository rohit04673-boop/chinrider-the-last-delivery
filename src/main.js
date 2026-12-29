import './style.css';
import { ChinRiderGame } from './core/game.js';
import { formatTime } from './utils/math.js';

const $ = (id) => document.getElementById(id);

const els = {
  sceneRoot: $('scene-root'),
  loading: $('loading-screen'),
  title: $('title-screen'),
  hud: $('hud'),
  touch: $('touch-controls'),
  toast: $('toast'),
  pauseModal: $('pause-modal'),
  settingsModal: $('settings-modal'),
  resultModal: $('result-modal'),
  ending: $('ending-screen'),
  webglError: $('webgl-error'),
  minimap: $('minimap-canvas'),

  missionId: $('hud-mission-id'),
  stage: $('hud-stage'),
  missionTitle: $('hud-mission-title'),
  missionTarget: $('hud-mission-target'),
  distance: $('hud-distance'),
  turnArrow: $('hud-turn-arrow'),
  turnLabel: $('hud-turn-label'),
  timer: $('hud-timer'),
  coins: $('hud-coins'),
  xp: $('hud-xp'),
  speed: $('hud-speed'),
  gear: $('hud-gear'),
  rpmFill: $('hud-rpm-fill'),
  healthFill: $('hud-health-fill'),

  resultTitle: $('result-title'),
  resultSub: $('result-sub'),
  btnNextMission: $('btn-next-mission')
};

let toastTimer = null;
function showToast(msg, duration = 2600) {
  els.toast.textContent = msg;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), duration);
}

let game = null;
let previousSettingsReturn = null;

try {
  game = new ChinRiderGame(
    els.sceneRoot,
    els.minimap,
    (ui) => {
      els.speed.textContent = ui.speedKmh;
      els.gear.textContent = ui.speedKmh < 1 ? 'N' : String(ui.gear);
      els.rpmFill.style.width = `${Math.min(100, (ui.rpm / 9800) * 100)}%`;
      els.healthFill.style.width = `${ui.health}%`;
      els.healthFill.style.background =
        ui.health > 50
          ? 'linear-gradient(90deg, #28c76f, #7ee8a2)'
          : ui.health > 25
            ? 'linear-gradient(90deg, #f5a623, #f8d46d)'
            : 'linear-gradient(90deg, #e11d2e, #ff6b6b)';

      els.missionId.textContent = `ORDER #${ui.mission.id}`;
      els.missionTitle.textContent = ui.mission.title;
      els.stage.textContent = ui.stage === 'toPickup' ? 'PICKUP' : 'DELIVER';
      els.missionTarget.textContent = ui.target ? `${ui.target.name} • ${ui.target.district}` : '';
      els.distance.textContent = `${ui.distance} m`;
      if (ui.nextTurn && els.turnArrow && els.turnLabel) {
        els.turnArrow.textContent = ui.nextTurn.arrow;
        els.turnLabel.textContent = ui.nextTurn.label;
      }
      els.timer.textContent = formatTime(ui.timeRemaining);
      els.coins.textContent = ui.coins;
      els.xp.textContent = ui.xp;
    },
    (event, payload) => {
      if (event === 'ready') {
        setTimeout(() => {
          els.loading.classList.add('hidden');
          els.title.classList.remove('hidden');
        }, 450);
      } else if (event === 'missionStart') {
        els.title.classList.add('hidden');
        els.pauseModal.classList.add('hidden');
        els.resultModal.classList.add('hidden');
        els.ending.classList.add('hidden');
        els.hud.classList.remove('hidden');
        els.touch.classList.add('is-enabled');
        showToast(`New Order: ${payload.title} — Head to ${payload.pickup.name}`);
      } else if (event === 'pickupComplete') {
        showToast(`Order picked up! Deliver to ${payload.dropoff.name}`);
      } else if (event === 'deliveryComplete') {
        els.hud.classList.add('hidden');
        els.touch.classList.remove('is-enabled');
        els.resultTitle.textContent = 'Delivery Complete!';
        els.resultSub.textContent = `${payload.mission.title} delivered! Earned ₹${payload.mission.rewardCoins + payload.timeBonus} (incl. time bonus) & ${payload.mission.rewardXp} XP.`;
        els.btnNextMission.classList.remove('hidden');
        els.resultModal.classList.remove('hidden');
      } else if (event === 'failed') {
        els.hud.classList.add('hidden');
        els.touch.classList.remove('is-enabled');
        els.resultTitle.textContent = 'Mission Failed';
        els.resultSub.textContent = payload.reason;
        els.btnNextMission.classList.add('hidden');
        els.resultModal.classList.remove('hidden');
      } else if (event === 'paused') {
        els.pauseModal.classList.remove('hidden');
        els.touch.classList.remove('is-enabled');
      } else if (event === 'resumed') {
        els.pauseModal.classList.add('hidden');
        els.touch.classList.add('is-enabled');
      } else if (event === 'title') {
        els.hud.classList.add('hidden');
        els.touch.classList.remove('is-enabled');
        els.pauseModal.classList.add('hidden');
        els.resultModal.classList.add('hidden');
        els.ending.classList.add('hidden');
        els.title.classList.remove('hidden');
      } else if (event === 'ending') {
        els.title.classList.add('hidden');
        els.hud.classList.add('hidden');
        els.touch.classList.remove('is-enabled');
        els.pauseModal.classList.add('hidden');
        els.resultModal.classList.add('hidden');
        els.ending.classList.remove('hidden');
        els.ending.scrollTop = 0;
      } else if (event === 'cameraMode') {
        const labels = {
          chase: 'Camera: Third-Person Chase',
          firstPerson: 'Camera: First-Person Cockpit',
          cinematic: 'Camera: Cinematic Follow',
          showcase: 'Camera: Vehicle Showcase'
        };
        showToast(labels[payload] || 'Camera Changed', 1500);
      } else if (event === 'collision') {
        showToast(`Impact! -${payload.dmg} Integrity`, 1100);
      } else if (event === 'muteChanged') {
        $('opt-mute').checked = payload;
        showToast(payload ? 'Audio Muted' : 'Audio Enabled', 1100);
      }
    }
  );

  // Sync settings dropdowns with initial state
  $('opt-quality').value = game.qualityId;
  $('opt-time').value = game.timePresetId;
  $('opt-weather').value = game.raining ? 'rain' : 'clear';

  // Bind touch controls
  document.querySelectorAll('[data-touch]').forEach((btn) => {
    game.input.bindTouchButton(btn, btn.dataset.touch);
  });

  // Title & HUD buttons
  $('btn-play').addEventListener('click', () => game.startNewGame());
  $('btn-ending-preview').addEventListener('click', () => game.startEnding(false));
  $('btn-pause').addEventListener('click', () => game.pause());
  $('btn-resume').addEventListener('click', () => game.resume());
  $('btn-restart-mission').addEventListener('click', () => game.restartCurrentMission());
  $('btn-camera').addEventListener('click', () => {
    const mode = game.camController.cycleMode();
    showToast(`Camera: ${mode}`, 1300);
  });
  $('btn-pause-ending').addEventListener('click', () => game.startEnding(false));
  $('btn-return-title').addEventListener('click', () => game.returnToTitle());

  $('btn-next-mission').addEventListener('click', () => game.nextMission());
  $('btn-retry-mission').addEventListener('click', () => game.restartCurrentMission());
  $('btn-result-title').addEventListener('click', () => game.returnToTitle());

  $('btn-ending-replay').addEventListener('click', () => game.startNewGame());
  $('btn-ending-home').addEventListener('click', () => game.returnToTitle());

  // Settings modal wiring
  const openSettings = (from) => {
    previousSettingsReturn = from;
    els.settingsModal.classList.remove('hidden');
  };
  $('btn-title-settings').addEventListener('click', () => openSettings('title'));
  $('btn-pause-settings').addEventListener('click', () => openSettings('pause'));
  $('btn-close-settings').addEventListener('click', () => {
    els.settingsModal.classList.add('hidden');
    if (previousSettingsReturn === 'pause') els.pauseModal.classList.remove('hidden');
  });

  $('opt-quality').addEventListener('change', (e) => game.applyQuality(e.target.value));
  $('opt-time').addEventListener('change', (e) => game.applyTimeOfDay(e.target.value));
  $('opt-weather').addEventListener('change', (e) => game.setRain(e.target.value === 'rain'));
  $('opt-motion-blur').addEventListener('input', (e) => game.setMotionBlur(parseFloat(e.target.value)));
  $('opt-master').addEventListener('input', (e) => game.audio.setVolume('master', parseFloat(e.target.value)));
  $('opt-music').addEventListener('input', (e) => game.audio.setVolume('music', parseFloat(e.target.value)));
  $('opt-sfx').addEventListener('input', (e) => game.audio.setVolume('sfx', parseFloat(e.target.value)));
  $('opt-mute').addEventListener('change', (e) => game.audio.setMuted(e.target.checked));

  game.startLoop();
} catch (err) {
  els.loading.classList.add('hidden');
  els.title.classList.remove('hidden');
  els.webglError.classList.remove('hidden');
  els.webglError.textContent = `WebGL initialization failed on this device: ${err.message}. You can still preview the ChinRider vision using VIEW ENDING.`;
  $('btn-play').disabled = true;
}
