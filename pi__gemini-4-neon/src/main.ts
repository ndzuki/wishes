import { DIFFICULTIES, DifficultyId, RunStats, STAGES } from './config';
import { GameModeState, PelicanRunnerEngine } from './game';

const STORAGE_BEST_KEY = 'pelican_metro_rush_best_v1';

const el = <T extends HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node as T;
};

let selectedDifficulty: DifficultyId = 'rush';
let selectedStageIndex = 0;
let bestScore = 0;
try {
  bestScore = Number(localStorage.getItem(STORAGE_BEST_KEY) || '0') || 0;
} catch {
  bestScore = 0;
}
let bannerHideTimer: number | null = null;
let flashTimer: number | null = null;
let lastPowerupHtml = '';

// DOM 引用
const mountEl = el<HTMLDivElement>('canvas-mount');
const hudBar = el<HTMLElement>('hud-bar');
const hudStageTag = el<HTMLSpanElement>('hud-stage-tag');
const hudStageName = el<HTMLElement>('hud-stage-name');
const hudDiffLabel = el<HTMLElement>('hud-diff-label');
const hudHearts = el<HTMLDivElement>('hud-hearts');
const hudDistance = el<HTMLSpanElement>('hud-distance');
const hudGoal = el<HTMLSpanElement>('hud-goal');
const hudProgressFill = el<HTMLDivElement>('hud-progress-fill');
const hudProgressRider = el<HTMLDivElement>('hud-progress-rider');
const hudPowerups = el<HTMLDivElement>('hud-powerups');
const hudScore = el<HTMLElement>('hud-score');
const hudCoins = el<HTMLElement>('hud-coins');
const hudCombo = el<HTMLElement>('hud-combo');
const btnMute = el<HTMLButtonElement>('btn-mute');
const btnPause = el<HTMLButtonElement>('btn-pause');

const eventBanner = el<HTMLDivElement>('event-banner');
const bannerSub = el<HTMLSpanElement>('banner-sub');
const bannerTitle = el<HTMLHeadingElement>('banner-title');
const bannerDesc = el<HTMLParagraphElement>('banner-desc');
const fxOverlay = el<HTMLDivElement>('fx-overlay');

const screenMenu = el<HTMLElement>('screen-menu');
const menuDiffList = el<HTMLDivElement>('menu-diff-list');
const menuStageGrid = el<HTMLDivElement>('menu-stage-grid');
const menuBestScore = el<HTMLSpanElement>('menu-best-score');
const btnStartCampaign = el<HTMLButtonElement>('btn-start-campaign');
const btnStartEndless = el<HTMLButtonElement>('btn-start-endless');

const screenPause = el<HTMLElement>('screen-pause');
const pauseStageInfo = el<HTMLParagraphElement>('pause-stage-info');
const btnResume = el<HTMLButtonElement>('btn-resume');
const btnRestartPause = el<HTMLButtonElement>('btn-restart-pause');
const btnQuitMenu = el<HTMLButtonElement>('btn-quit-menu');

const screenResult = el<HTMLElement>('screen-result');
const resultKicker = el<HTMLDivElement>('result-kicker');
const resultTitle = el<HTMLHeadingElement>('result-title');
const resultSubtitle = el<HTMLParagraphElement>('result-subtitle');
const resScore = el<HTMLElement>('res-score');
const resDist = el<HTMLElement>('res-dist');
const resCoins = el<HTMLElement>('res-coins');
const resCombo = el<HTMLElement>('res-combo');
const btnNextStage = el<HTMLButtonElement>('btn-next-stage');
const btnRetry = el<HTMLButtonElement>('btn-retry');
const btnResultMenu = el<HTMLButtonElement>('btn-result-menu');

function updateBestScore(score: number): void {
  if (score > bestScore) {
    bestScore = score;
    try {
      localStorage.setItem(STORAGE_BEST_KEY, String(bestScore));
    } catch {
      // 忽略受限环境下的存储异常
    }
  }
  menuBestScore.textContent = `历史最高：${bestScore.toLocaleString()}`;
}

function clearBanner(): void {
  eventBanner.classList.add('hidden');
  if (bannerHideTimer !== null) {
    window.clearTimeout(bannerHideTimer);
    bannerHideTimer = null;
  }
}

function showBanner(sub: string, title: string, desc: string): void {
  bannerSub.textContent = sub;
  bannerTitle.textContent = title;
  bannerDesc.textContent = desc;
  eventBanner.classList.remove('hidden');
  if (bannerHideTimer !== null) window.clearTimeout(bannerHideTimer);
  bannerHideTimer = window.setTimeout(() => {
    eventBanner.classList.add('hidden');
  }, 2600);
}

function triggerFlash(kind: 'hit' | 'boost' | 'clear'): void {
  fxOverlay.classList.remove('flash-hit', 'flash-boost', 'flash-clear');
  void fxOverlay.offsetWidth;
  fxOverlay.classList.add(`flash-${kind}`);
  if (flashTimer !== null) window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    fxOverlay.classList.remove('flash-hit', 'flash-boost', 'flash-clear');
  }, 340);
}

function renderHud(stats: RunStats): void {
  const stage = STAGES[stats.stageIndex];
  const diff = engine.getDifficulty();

  hudStageTag.textContent = stage.code;
  hudStageName.textContent = stage.name;
  hudDiffLabel.textContent = diff.name;

  // 护盾血量点
  const totalSlots = Math.max(stats.maxHearts, stats.hearts);
  let heartsHtml = '';
  for (let i = 0; i < totalSlots; i++) {
    heartsHtml += `<span class="heart-pip ${i < stats.hearts ? '' : 'lost'}"></span>`;
  }
  if (hudHearts.innerHTML !== heartsHtml) {
    hudHearts.innerHTML = heartsHtml;
  }

  hudDistance.textContent = `${stats.stageDistance} m`;
  hudGoal.textContent = stats.endless ? `切换倒计 ${Math.max(0, stats.stageGoal - stats.stageDistance)} m` : `/ ${stats.stageGoal} m`;
  const pct = Math.min(100, (stats.stageDistance / Math.max(1, stats.stageGoal)) * 100);
  hudProgressFill.style.width = `${pct.toFixed(1)}%`;
  hudProgressRider.style.left = `${pct.toFixed(1)}%`;

  hudScore.textContent = stats.score.toLocaleString();
  hudCoins.textContent = String(stats.coins);
  hudCombo.textContent = `x${stats.combo}`;

  // 激活中的道具倒计时（仅内容变化时更新 DOM）
  const chips: string[] = [];
  if (stats.powerups.magnet > 0) {
    chips.push(`<span class="powerup-chip magnet">🧲 鲜鱼磁铁 ${stats.powerups.magnet.toFixed(1)}s</span>`);
  }
  if (stats.powerups.boost > 0) {
    chips.push(`<span class="powerup-chip boost">🚀 涡轮冲刺 ${stats.powerups.boost.toFixed(1)}s</span>`);
  }
  const nextPowerupHtml = chips.join('');
  if (nextPowerupHtml !== lastPowerupHtml) {
    lastPowerupHtml = nextPowerupHtml;
    hudPowerups.innerHTML = nextPowerupHtml;
  }
}

function handleStateChange(state: GameModeState, stats: RunStats): void {
  updateBestScore(stats.score);

  if (state === 'menu') {
    clearBanner();
  }

  screenMenu.classList.toggle('hidden', state !== 'menu');
  screenPause.classList.toggle('hidden', state !== 'paused');
  hudBar.classList.toggle('hidden', state === 'menu');

  const isResult = state === 'stage-clear' || state === 'game-over' || state === 'campaign-victory';
  screenResult.classList.toggle('hidden', !isResult);

  const stage = STAGES[stats.stageIndex];

  if (state === 'paused') {
    pauseStageInfo.textContent = `当前赛道：${stage.code} ${stage.name}（${engine.getDifficulty().name}）`;
  }

  if (isResult) {
    clearBanner();
    resScore.textContent = stats.score.toLocaleString();
    resDist.textContent = `${stats.distance} m`;
    resCoins.textContent = String(stats.coins);
    resCombo.textContent = `x${stats.maxCombo}`;

    if (state === 'stage-clear') {
      const next = STAGES[stats.stageIndex + 1];
      resultKicker.textContent = `${stage.code} CLEAR`;
      resultTitle.textContent = `${stage.name} 通关！`;
      resultSubtitle.textContent = `下一站即将驶入：${next.code}「${next.name}」— ${next.subtitle}`;
      btnNextStage.classList.remove('hidden');
      btnNextStage.textContent = `驶入 ${next.name} →`;
      btnRetry.textContent = '重刷本关刷新纪录';
    } else if (state === 'campaign-victory') {
      resultKicker.textContent = 'ALL 5 BIOMES CONQUERED';
      resultTitle.textContent = '五境大满贯冠军！';
      resultSubtitle.textContent = `鹈鹕骑手已成功征服海滨、竹谷、峡谷、极光冰川与赛博港湾全部五条轨道！`;
      btnNextStage.classList.add('hidden');
      btnRetry.textContent = '再挑战一轮';
    } else {
      resultKicker.textContent = 'DERAILED';
      resultTitle.textContent = '单车翻车啦！';
      resultSubtitle.textContent = `倒在了 ${stage.code}「${stage.name}」第 ${stats.stageDistance} 米处，调整节奏再冲一次！`;
      btnNextStage.classList.add('hidden');
      btnRetry.textContent = '原地复活重来';
    }
  }
}

const engine = new PelicanRunnerEngine(mountEl, {
  onHudUpdate: renderHud,
  onStateChange: handleStateChange,
  onBanner: showBanner,
  onFlashEffect: triggerFlash,
});

// ------------------ 渲染选关与难度面板 ------------------

function renderMenuPanels(): void {
  updateBestScore(bestScore);

  menuDiffList.innerHTML = '';
  for (const d of DIFFICULTIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `diff-btn ${d.id === selectedDifficulty ? 'active' : ''}`;
    btn.style.setProperty('--diff-accent', d.accentHex);
    btn.innerHTML = `
      <div class="diff-top">
        <span class="diff-name">${d.name}</span>
        <span class="diff-tag">${d.enTag}</span>
      </div>
      <div class="diff-desc">${d.summary}</div>
    `;
    btn.addEventListener('click', () => {
      selectedDifficulty = d.id;
      engine.setDifficulty(d.id);
      renderMenuPanels();
    });
    menuDiffList.appendChild(btn);
  }

  const activeDiff = DIFFICULTIES.find((d) => d.id === selectedDifficulty) || DIFFICULTIES[1];
  menuStageGrid.innerHTML = '';
  for (const s of STAGES) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `stage-card ${s.index === selectedStageIndex ? 'active' : ''}`;
    const goalM = Math.round(s.baseGoalMeters * activeDiff.goalScale);
    card.innerHTML = `
      <div class="stage-swatch" style="background: ${s.cardGradient}">
        <span class="stage-code">${s.code}</span>
        <span class="stage-goal-pill">${goalM}m</span>
      </div>
      <div class="stage-body">
        <div class="stage-name">${s.name}</div>
        <div class="stage-en">${s.enName}</div>
        <div class="stage-sub">${s.subtitle}</div>
      </div>
    `;
    card.addEventListener('click', () => {
      selectedStageIndex = s.index;
      engine.previewStage(s.index);
      renderMenuPanels();
    });
    menuStageGrid.appendChild(card);
  }
}

renderMenuPanels();

// ------------------ 按钮事件 ------------------

btnStartCampaign.addEventListener('click', () => {
  engine.startRun({ stageIndex: selectedStageIndex, difficultyId: selectedDifficulty, endless: false });
});

btnStartEndless.addEventListener('click', () => {
  engine.startRun({ stageIndex: selectedStageIndex, difficultyId: selectedDifficulty, endless: true });
});

btnPause.addEventListener('click', () => engine.togglePause());
btnResume.addEventListener('click', () => engine.togglePause());
btnRestartPause.addEventListener('click', () => {
  const st = engine.getStats();
  engine.startRun({ stageIndex: st.stageIndex, difficultyId: selectedDifficulty, endless: st.endless });
});
btnQuitMenu.addEventListener('click', () => {
  engine.returnToMenu();
  renderMenuPanels();
});

btnNextStage.addEventListener('click', () => {
  engine.startNextCampaignStage();
});

btnRetry.addEventListener('click', () => {
  const st = engine.getStats();
  const nextIdx = engine.getState() === 'campaign-victory' ? 0 : st.stageIndex;
  engine.startRun({ stageIndex: nextIdx, difficultyId: selectedDifficulty, endless: st.endless });
});

btnResultMenu.addEventListener('click', () => {
  selectedStageIndex = engine.getStats().stageIndex;
  engine.returnToMenu();
  engine.previewStage(selectedStageIndex);
  renderMenuPanels();
});

btnMute.addEventListener('click', () => {
  const muted = engine.sound.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

// ------------------ 键盘与触屏滑动操控 ------------------

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) {
    e.preventDefault();
  }
  if (key === 'm') {
    const muted = engine.sound.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
    return;
  }
  if (key === 'p' || key === 'escape') {
    if (engine.getState() === 'playing' || engine.getState() === 'paused') {
      engine.togglePause();
    }
    return;
  }
  if (engine.getState() !== 'playing') return;

  if (key === 'a' || key === 'arrowleft') engine.moveLane(-1);
  else if (key === 'd' || key === 'arrowright') engine.moveLane(1);
  else if (key === 'w' || key === 'arrowup' || key === ' ') engine.jump();
  else if (key === 's' || key === 'arrowdown') engine.duckOrSlam();
});

let touchStartX = 0;
let touchStartY = 0;
window.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length === 0) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  },
  { passive: true },
);

window.addEventListener(
  'touchend',
  (e) => {
    if (engine.getState() !== 'playing' || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.hypot(dx, dy) < 28) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      engine.moveLane(dx > 0 ? 1 : -1);
    } else if (dy < 0) {
      engine.jump();
    } else {
      engine.duckOrSlam();
    }
  },
  { passive: true },
);

// 暴露只读/验收调试钩子，便于核验多关卡切换和状态
(window as unknown as Record<string, unknown>).__PELICAN_METRO__ = {
  engine,
  stages: STAGES,
  difficulties: DIFFICULTIES,
};
