import './style.css';
import { BIKES, STAGES } from './types';
import { BeakRashEngine, RaceFinishSummary } from './engine';

const STORAGE_KEY = 'beak_rash_66_save_v1';

interface GarageSave {
  cash: number;
  ownedBikes: string[];
  selectedBikeId: string;
  selectedStageId: string;
}

function loadGarageSave(): GarageSave {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GarageSave>;
      return {
        cash: typeof parsed.cash === 'number' ? parsed.cash : 300,
        ownedBikes: Array.isArray(parsed.ownedBikes) && parsed.ownedBikes.length > 0 ? parsed.ownedBikes : ['rust-anchor'],
        selectedBikeId: typeof parsed.selectedBikeId === 'string' ? parsed.selectedBikeId : 'rust-anchor',
        selectedStageId: typeof parsed.selectedStageId === 'string' ? parsed.selectedStageId : STAGES[0].id,
      };
    }
  } catch {
    // 忽略隐私模式读取异常
  }
  return {
    cash: 300,
    ownedBikes: ['rust-anchor'],
    selectedBikeId: 'rust-anchor',
    selectedStageId: STAGES[0].id,
  };
}

function persistGarageSave(data: GarageSave): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 忽略隐私模式写入异常
  }
}

function bootstrap(): void {
  const canvas = document.getElementById('road-canvas') as HTMLCanvasElement;
  const menuScreen = document.getElementById('menu-screen')!;
  const resultScreen = document.getElementById('result-screen')!;
  const stageCardsEl = document.getElementById('stage-cards')!;
  const bikeCardsEl = document.getElementById('bike-cards')!;
  const menuCashEl = document.getElementById('menu-cash')!;
  const touchControlsEl = document.getElementById('touch-controls')!;

  const save = loadGarageSave();
  let selectedStage = STAGES.find((s) => s.id === save.selectedStageId) ?? STAGES[0];
  let selectedBike = BIKES.find((b) => b.id === save.selectedBikeId) ?? BIKES[0];

  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  const engine = new BeakRashEngine(canvas, (summary: RaceFinishSummary) => {
    touchControlsEl.classList.add('hidden');
    showRaceSummary(summary);
  });

  engine.cash = save.cash;
  engine.ownedBikes = new Set(save.ownedBikes);

  const renderMenuCards = () => {
    menuCashEl.textContent = String(engine.cash);

    stageCardsEl.innerHTML = '';
    for (const st of STAGES) {
      const card = document.createElement('div');
      card.className = `pick-card${st.id === selectedStage.id ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="card-head">
          <span>${st.name}</span>
          <span>${(st.length / 1000).toFixed(1)} km</span>
        </div>
        <div class="card-desc">${st.subtitle}</div>
        <div class="card-meta">头名基础赏金 $${Math.round(st.basePrize * 1.5)} · 警力指数 ${Math.round(st.copAggro * 100)}%</div>
      `;
      card.addEventListener('click', () => {
        selectedStage = st;
        engine.loadShowroomPreview(selectedStage, selectedBike);
        syncSave();
        renderMenuCards();
      });
      stageCardsEl.appendChild(card);
    }

    bikeCardsEl.innerHTML = '';
    for (const bk of BIKES) {
      const owned = engine.ownedBikes.has(bk.id);
      const isSelected = bk.id === selectedBike.id;
      const card = document.createElement('div');
      card.className = `pick-card${isSelected ? ' selected' : ''}`;

      const topKmh = Math.round(bk.topSpeed * 3.8);
      const statusTag = owned ? (isSelected ? '✓ 当前座驾' : '已拥有 · 点击出战') : `💰 $${bk.price} 购买解锁`;

      card.innerHTML = `
        <div class="card-head">
          <span>${bk.name}</span>
          <span>${topKmh} km/h</span>
        </div>
        <div class="card-desc">${bk.desc}</div>
        <div class="card-meta">${statusTag} · 护甲 ${bk.armor}</div>
      `;

      card.addEventListener('click', () => {
        if (owned) {
          selectedBike = bk;
          engine.loadShowroomPreview(selectedStage, selectedBike);
          syncSave();
          renderMenuCards();
        } else if (engine.cash >= bk.price) {
          engine.cash -= bk.price;
          engine.ownedBikes.add(bk.id);
          selectedBike = bk;
          engine.audio.unlock();
          engine.audio.playGulpFish();
          engine.loadShowroomPreview(selectedStage, selectedBike);
          syncSave();
          renderMenuCards();
        } else {
          card.style.borderColor = '#e63229';
          setTimeout(() => renderMenuCards(), 350);
        }
      });

      bikeCardsEl.appendChild(card);
    }
  };

  const syncSave = () => {
    persistGarageSave({
      cash: engine.cash,
      ownedBikes: [...engine.ownedBikes],
      selectedBikeId: selectedBike.id,
      selectedStageId: selectedStage.id,
    });
  };

  let lastFinishRank = 8;

  const showRaceSummary = (sum: RaceFinishSummary) => {
    lastFinishRank = sum.rank;
    syncSave();
    resultScreen.classList.remove('hidden');

    const ordinal = ['1st 🏆', '2nd 🥈', '3rd 🥉', '4th', '5th', '6th', '7th', '8th'][sum.rank - 1] ?? `${sum.rank}th`;
    document.getElementById('res-badge')!.textContent =
      sum.rank === 1 ? 'HIGHWAY KING · 公路霸主' : sum.rank <= 3 ? 'PODIUM BRAWLER · 领奖台恶霸' : 'ROAD SURVIVOR · 街头幸存者';
    document.getElementById('res-title')!.textContent = `${sum.stageName} · 第 ${sum.rank} 名冲线！`;
    document.getElementById('res-flavor')!.textContent =
      sum.rank === 1
        ? '你的大长喙和重机尾气统治了整条国道，所有飞鸟恶棍都在吃你的尾尘！'
        : `全程干翻 ${sum.koCount} 名骑手、空手夺刃 ${sum.stealCount} 次。回黑市鱼港换台更猛的重机再来血洗榜首！`;

    document.getElementById('res-rank')!.textContent = ordinal;
    document.getElementById('res-ko')!.textContent = String(sum.koCount);
    document.getElementById('res-steal')!.textContent = String(sum.stealCount);
    document.getElementById('res-bounty')!.textContent = `+$${sum.bountyEarned}`;
  };

  document.getElementById('btn-start-race')!.addEventListener('click', () => {
    menuScreen.classList.add('hidden');
    resultScreen.classList.add('hidden');
    if (isTouchDevice) touchControlsEl.classList.remove('hidden');
    engine.startRace(selectedStage, selectedBike);
  });

  document.getElementById('btn-toggle-audio')!.addEventListener('click', (e) => {
    engine.audio.unlock();
    const on = engine.audio.toggle();
    (e.currentTarget as HTMLButtonElement).textContent = on ? '🔊 摇滚引擎：开' : '🔇 摇滚引擎：关';
  });

  document.getElementById('btn-next-stage')!.addEventListener('click', () => {
    resultScreen.classList.add('hidden');
    menuScreen.classList.remove('hidden');
    // 若跑进前三名，自动预选下一条更刺激的赛段
    const curIdx = STAGES.findIndex((s) => s.id === selectedStage.id);
    if (lastFinishRank <= 3 && curIdx >= 0 && curIdx < STAGES.length - 1) {
      selectedStage = STAGES[curIdx + 1];
    }
    engine.loadShowroomPreview(selectedStage, selectedBike);
    renderMenuCards();
  });

  document.getElementById('btn-retry-stage')!.addEventListener('click', () => {
    resultScreen.classList.add('hidden');
    if (isTouchDevice) touchControlsEl.classList.remove('hidden');
    engine.startRace(selectedStage, selectedBike);
  });

  renderMenuCards();
  engine.loadShowroomPreview(selectedStage, selectedBike);

  let prev = performance.now();
  const frame = (now: number) => {
    const dt = (now - prev) / 1000;
    prev = now;
    engine.tick(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

bootstrap();
