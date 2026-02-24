// =============================
// VestLab Dashboard — Focus Timer + Streak (localStorage)
// =============================

const STORE_KEY = "vestlab_focus_v1";

function pad2(n){ return String(n).padStart(2, "0"); }

function todayKey(d = new Date()){
  // YYYY-MM-DD (local)
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${y}-${m}-${day}`;
}

function formatHM(minutes){
  minutes = Math.max(0, Math.floor(minutes));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function formatClock(ms){
  ms = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

function loadState(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return null;
    return JSON.parse(raw);
  }catch{
    return null;
  }
}

function saveState(state){
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function defaultState(){
  return {
    // minutos focados por dia: { "YYYY-MM-DD": 35 }
    days: {},

    // configurações
    goalMin: 25,
    streakMin: 20,

    // sessão atual
    session: {
      running: false,
      startedAt: null,     // timestamp ms
      elapsedMs: 0         // acumulado na sessão (pauses)
    }
  };
}

function getState(){
  const s = loadState();
  if(!s) return defaultState();

  // migração / defaults
  if(!s.days) s.days = {};
  if(!s.session) s.session = { running:false, startedAt:null, elapsedMs:0 };
  if(typeof s.goalMin !== "number") s.goalMin = 25;
  if(typeof s.streakMin !== "number") s.streakMin = 20;

  return s;
}

function addMinutesToToday(state, addMin){
  const key = todayKey();
  const current = Number(state.days[key] || 0);
  state.days[key] = current + addMin;
}

function minutesToday(state){
  const key = todayKey();
  return Number(state.days[key] || 0);
}

function calcStreak(state){
  // streak = dias consecutivos (até hoje) com minutes >= streakMin
  const min = Number(state.streakMin || 20);
  let d = new Date();
  let streak = 0;

  while(true){
    const key = todayKey(d);
    const val = Number(state.days[key] || 0);
    if(val >= min){
      streak += 1;
      d.setDate(d.getDate() - 1);
    }else{
      break;
    }
  }
  return streak;
}

// -------------------- UI refs
const elClock = document.getElementById("sessionClock");
const elStatus = document.getElementById("sessionStatus");

const elFocusTodayKpi = document.getElementById("focusTodayKpi");
const elStreakKpi = document.getElementById("streakKpi");

const elFocusTodayPanel = document.getElementById("focusTodayPanel");
const elStreakPanel = document.getElementById("streakPanel");

const btnStart = document.getElementById("btnStart");
const btnPause = document.getElementById("btnPause");
const btnStop  = document.getElementById("btnStop");
const btnResetDay = document.getElementById("btnResetDay");

const selGoal = document.getElementById("sessionGoal");
const selStreakMin = document.getElementById("streakMin");
const elGoalLabel = document.getElementById("sessionGoalLabel");

let state = getState();
let tickTimer = null;

function sessionNowMs(){
  const s = state.session;
  if(!s.running) return s.elapsedMs || 0;
  const now = Date.now();
  return (s.elapsedMs || 0) + (now - (s.startedAt || now));
}

function setRunningUI(running){
  if(!btnStart || !btnPause || !btnStop) return;

  btnStart.disabled = running;
  btnPause.disabled = !running;
  btnStop.disabled = !running;

  if(elStatus){
    elStatus.textContent = running ? "Rodando" : "Parado";
    elStatus.classList.toggle("tag-green", running);
    elStatus.classList.toggle("tag-blue", !running);
  }
}

function refreshUI(){
  // configs
  if(selGoal){
    selGoal.value = String(state.goalMin);
  }
  if(selStreakMin){
    selStreakMin.value = String(state.streakMin);
  }
  if(elGoalLabel){
    elGoalLabel.textContent = `${state.goalMin}m`;
  }

  // values
  const todayMin = minutesToday(state);
  const streak = calcStreak(state);

  const todayText = formatHM(todayMin);

  if(elFocusTodayKpi) elFocusTodayKpi.textContent = todayText;
  if(elFocusTodayPanel) elFocusTodayPanel.textContent = todayText;

  const streakText = `${streak} dia${streak === 1 ? "" : "s"}`;
  if(elStreakKpi) elStreakKpi.textContent = streakText;
  if(elStreakPanel) elStreakPanel.textContent = streakText;

  // clock
  if(elClock) elClock.textContent = formatClock(sessionNowMs());

  setRunningUI(!!state.session.running);
}

function startTick(){
  if(tickTimer) return;
  tickTimer = setInterval(()=>{
    if(elClock) elClock.textContent = formatClock(sessionNowMs());
  }, 250);
}

function stopTick(){
  if(!tickTimer) return;
  clearInterval(tickTimer);
  tickTimer = null;
}

function startSession(){
  if(state.session.running) return;

  state.session.running = true;
  state.session.startedAt = Date.now();
  saveState(state);

  setRunningUI(true);
  startTick();
}

function pauseSession(){
  if(!state.session.running) return;

  // acumula tempo até agora e pausa
  const now = Date.now();
  const started = state.session.startedAt || now;
  state.session.elapsedMs = (state.session.elapsedMs || 0) + (now - started);

  state.session.running = false;
  state.session.startedAt = null;

  saveState(state);
  setRunningUI(false);
  stopTick();
  refreshUI();
}

function stopSessionAndCommit(){
  // encerra sessão e soma em "hoje"
  const ms = sessionNowMs();
  const minutes = Math.floor(ms / 60000);

  // reseta sessão
  state.session.running = false;
  state.session.startedAt = null;
  state.session.elapsedMs = 0;

  if(minutes > 0){
    addMinutesToToday(state, minutes);
  }

  saveState(state);
  setRunningUI(false);
  stopTick();
  refreshUI();
}

function resetToday(){
  // debug / ajuste: zera só o dia de hoje
  const key = todayKey();
  state.days[key] = 0;
  saveState(state);
  refreshUI();
}

// -------------------- Events
if(selGoal){
  selGoal.addEventListener("change", ()=>{
    state.goalMin = Number(selGoal.value || 25);
    saveState(state);
    refreshUI();
  });
}
if(selStreakMin){
  selStreakMin.addEventListener("change", ()=>{
    state.streakMin = Number(selStreakMin.value || 20);
    saveState(state);
    refreshUI();
  });
}

btnStart?.addEventListener("click", startSession);
btnPause?.addEventListener("click", pauseSession);
btnStop?.addEventListener("click", stopSessionAndCommit);
btnResetDay?.addEventListener("click", resetToday);

// Se atualizar a página com sessão rodando, continua o relógio
(function init(){
  // Ajusta classes do status
  if(elStatus){
    elStatus.classList.add("tag"); // garante visual
    elStatus.classList.add("tag-blue");
  }

  refreshUI();

  if(state.session.running){
    // Se estava rodando, mantém tick
    setRunningUI(true);
    startTick();
  }
})();