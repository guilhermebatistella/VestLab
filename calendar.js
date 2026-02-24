// =============================
// VestLab Calendar (Week View) - FIX PRO (FINAL)
// - Header padronizado (dia em cima / data em baixo)
// - Eventos posicionados em PX (sem calc com 1fr)
// - Proporcional real por minuto
// - Sidebar estável (não “sobe”)
// - Salva em localStorage
// =============================
const STORAGE_KEY = "vestlab_events_v1";

// horários exibidos
const START_HOUR = 6;
const END_HOUR = 22;
const SLOT_MIN = 30; // 30 min por linha

const weekBody = document.getElementById("weekBody");
const weekRange = document.getElementById("weekRange");
const btnNewEvent = document.getElementById("btnNewEvent");
const modalBackdrop = document.getElementById("modalBackdrop");
const modalClose = document.getElementById("modalClose");
const cancelBtn = document.getElementById("cancelBtn");
const deleteBtn = document.getElementById("deleteBtn");
const eventForm = document.getElementById("eventForm");
const todayList = document.getElementById("todayList");

const prevWeek = document.getElementById("prevWeek");
const nextWeek = document.getElementById("nextWeek");
const goToday = document.getElementById("goToday");

const filterCheckboxes = Array.from(document.querySelectorAll("[data-filter]"));

const fields = {
  id: document.getElementById("eventId"),
  title: document.getElementById("title"),
  type: document.getElementById("type"),
  date: document.getElementById("date"),
  subject: document.getElementById("subject"),
  start: document.getElementById("start"),
  end: document.getElementById("end"),
  desc: document.getElementById("desc"),
  status: document.getElementById("status"),
  group: document.getElementById("group"),
};

function pad(n) { return String(n).padStart(2, "0"); }
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

// -------- Storage
function loadEvents() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveEvents(events) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

// -------- Date helpers
function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0 Sun
  const diff = (day === 0 ? -6 : 1) - day; // Monday start
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}
function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}
function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function ymd(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
function formatBR(d) {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
function formatWeekday(d) {
  return d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
}
function formatDateDM(d) {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
function minutesFromTime(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

// -------- Grid metrics
let GRID = {
  timeColW: 90,
  dayColW: 120,
  pxPerMin: 1.4,
  minStart: START_HOUR * 60,
  minEnd: END_HOUR * 60,
};

function recalcGridMetrics() {
  const firstTimeCell = document.querySelector(".slot-time");
  const firstSlotCell = document.querySelector('.slot-cell[data-day-offset="0"][data-slot-index="0"]');
  const firstRow = document.querySelector(".slot-row");

  if (!firstTimeCell || !firstSlotCell || !firstRow) return;

  const timeW = Math.round(firstTimeCell.getBoundingClientRect().width);
  const dayW = Math.round(firstSlotCell.getBoundingClientRect().width);
  const rowH = firstRow.getBoundingClientRect().height;

  GRID.timeColW = timeW || GRID.timeColW;
  GRID.dayColW = dayW || GRID.dayColW;
  GRID.pxPerMin = (rowH / SLOT_MIN);
}

// -------- UI: Modal
function openModal(editEvent = null) {
  modalBackdrop.classList.add("show");
  modalBackdrop.setAttribute("aria-hidden", "false");

  if (editEvent) {
    document.getElementById("modalTitle").textContent = "Editar evento";
    fields.id.value = editEvent.id;
    fields.title.value = editEvent.title;
    fields.type.value = editEvent.type;
    fields.date.value = editEvent.date;
    fields.subject.value = editEvent.subject || "";
    fields.start.value = editEvent.start;
    fields.end.value = editEvent.end;
    fields.desc.value = editEvent.desc || "";
    fields.status.value = editEvent.status || "planejado";
    fields.group.value = editEvent.group || "";
    deleteBtn.style.display = "inline-flex";
  } else {
    document.getElementById("modalTitle").textContent = "Criar evento";
    fields.id.value = "";
    fields.title.value = "";
    fields.type.value = "prova";
    fields.date.value = ymd(new Date());
    fields.subject.value = "";
    fields.start.value = "08:00";
    fields.end.value = "09:00";
    fields.desc.value = "";
    fields.status.value = "planejado";
    fields.group.value = "";
    deleteBtn.style.display = "none";
  }
}
function closeModal() {
  modalBackdrop.classList.remove("show");
  modalBackdrop.setAttribute("aria-hidden", "true");
}

btnNewEvent.addEventListener("click", (e) => { e.preventDefault(); openModal(); });
modalClose.addEventListener("click", closeModal);
cancelBtn.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});

// -------- Week navigation
let currentWeekStart = startOfWeek(new Date());

prevWeek.addEventListener("click", () => { currentWeekStart = addDays(currentWeekStart, -7); renderAll(); });
nextWeek.addEventListener("click", () => { currentWeekStart = addDays(currentWeekStart, +7); renderAll(); });
goToday.addEventListener("click", () => { currentWeekStart = startOfWeek(new Date()); renderAll(); });

// -------- Filters
function getActiveFilters() {
  const active = new Set();
  filterCheckboxes.forEach(c => { if (c.checked) active.add(c.getAttribute("data-filter")); });
  return active;
}
filterCheckboxes.forEach(c => c.addEventListener("change", () => {
  // não precisa rebuildar tudo, só redesenhar blocos + lista
  requestAnimationFrame(() => {
    recalcGridMetrics();
    renderEvents();
    renderTodayList();
  });
}));

// -------- Render header
function renderWeekHeader() {
  const d1 = addDays(currentWeekStart, 0);
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(d1, i));

  const heads = ["d1","d2","d3","d4","d5","d6","d7"].map(id => document.getElementById(id));

  heads.forEach((el, idx) => {
    const d = days[idx];
    el.innerHTML = `
      <span class="head-dow">${escapeHtml(formatWeekday(d))}</span>
      <span class="head-date">${escapeHtml(formatDateDM(d))}</span>
    `;
  });

  const rangeText = `${formatBR(days[0])} — ${formatBR(days[6])}`;
  weekRange.textContent = `Semana ${rangeText}`;
}

// -------- Build grid
function buildTimeRows() {
  weekBody.innerHTML = "";
  const totalSlots = ((END_HOUR - START_HOUR) * 60) / SLOT_MIN;

  for (let s = 0; s <= totalSlots; s++) {
    const row = document.createElement("div");
    row.className = "slot-row";

    const time = document.createElement("div");
    time.className = "slot-time";
    const minutes = START_HOUR * 60 + s * SLOT_MIN;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    time.textContent = `${pad(h)}:${pad(m)}`;
    row.appendChild(time);

    for (let d = 0; d < 7; d++) {
      const cell = document.createElement("div");
      cell.className = "slot-cell";
      cell.dataset.dayOffset = String(d);
      cell.dataset.slotIndex = String(s);

      // dblclick cria evento com horário sugerido (você pode editar início/fim no modal)
      cell.addEventListener("dblclick", () => {
        const dayDate = ymd(addDays(currentWeekStart, d));
        const startMin = START_HOUR * 60 + s * SLOT_MIN;
        const endMin = startMin + 60;

        openModal(null);
        fields.type.value = "atividade";
        fields.date.value = dayDate;
        fields.start.value = `${pad(Math.floor(startMin / 60))}:${pad(startMin % 60)}`;
        fields.end.value = `${pad(Math.floor(endMin / 60))}:${pad(endMin % 60)}`;
      });

      row.appendChild(cell);
    }

    weekBody.appendChild(row);
  }
}

// -------- Render events
function renderEvents() {
  document.querySelectorAll(".event-block").forEach(el => el.remove());

  const events = loadEvents();
  const activeFilters = getActiveFilters();

  events.forEach(ev => {
    if (!activeFilters.has(ev.type)) return;

    const evDate = new Date(ev.date + "T00:00:00");
    const diffDays = Math.round((startOfDay(evDate) - startOfDay(currentWeekStart)) / (1000 * 60 * 60 * 24));
    if (diffDays < 0 || diffDays > 6) return;

    const dayOffset = diffDays;

    const startMin = minutesFromTime(ev.start);
    const endMin = minutesFromTime(ev.end);

    const minStart = GRID.minStart;
    const minEnd = GRID.minEnd;

    const clampedStart = clamp(startMin, minStart, minEnd);
    const clampedEnd = clamp(endMin, minStart, minEnd);

    const topPx = (clampedStart - minStart) * GRID.pxPerMin;
    const heightPx = Math.max(24, (clampedEnd - clampedStart) * GRID.pxPerMin - 6);

    const leftPx = GRID.timeColW + (dayOffset * GRID.dayColW) + 6;
    const widthPx = GRID.dayColW - 12;

    const block = document.createElement("div");
    block.className = `event-block type-${ev.type} status-${ev.status}`;
    block.style.left = `${leftPx}px`;
    block.style.top = `${topPx + 4}px`;
    block.style.height = `${heightPx}px`;
    block.style.width = `${widthPx}px`;

    block.innerHTML = `
      <div class="event-title">${escapeHtml(ev.title || "Evento")}</div>
      <div class="event-meta">${escapeHtml(ev.subject || "")}</div>
      <div class="event-time">${escapeHtml(ev.start)}–${escapeHtml(ev.end)}</div>
    `;

    block.addEventListener("click", () => openModal(ev));
    weekBody.appendChild(block);
  });
}

// -------- Side list (today)
function renderTodayList() {
  const events = loadEvents();
  const today = ymd(new Date());
  const activeFilters = getActiveFilters();

  const todays = events
    .filter(e => e.date === today && activeFilters.has(e.type))
    .sort((a, b) => minutesFromTime(a.start) - minutesFromTime(b.start));

  todayList.innerHTML = "";

  if (todays.length === 0) {
    todayList.innerHTML = `<div class="empty">Sem eventos para hoje.</div>`;
    return;
  }

  todays.forEach(ev => {
    const item = document.createElement("div");
    item.className = `side-item type-${ev.type}`;
    item.innerHTML = `
      <div class="side-item-top">
        <span class="side-item-title">${escapeHtml(ev.title)}</span>
        <span class="side-item-time">${escapeHtml(ev.start)}</span>
      </div>
      <div class="side-item-sub">${escapeHtml(ev.subject || "")}</div>
      <div class="side-item-badge">${labelType(ev.type)} • ${labelStatus(ev.status)}</div>
    `;
    item.addEventListener("click", () => openModal(ev));
    todayList.appendChild(item);
  });
}

function labelType(t) {
  return ({ prova:"Prova", atividade:"Atividade", simulado:"Simulado", revisao:"Revisão", meta:"Meta" }[t] || "Evento");
}
function labelStatus(s) {
  return ({
    planejado:"Planejado",
    em_andamento:"Em andamento",
    concluido:"Concluído",
    atrasado:"Atrasado"
  }[s] || "Planejado");
}

// -------- CRUD
eventForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const title = fields.title.value.trim();
  const type = fields.type.value;
  const date = fields.date.value;
  const subject = fields.subject.value.trim();
  const start = fields.start.value;
  const end = fields.end.value;
  const desc = fields.desc.value.trim();
  const status = fields.status.value;
  const group = fields.group.value.trim();

  if (!title) return;

  if (minutesFromTime(end) <= minutesFromTime(start)) {
    alert("O horário final precisa ser maior que o início.");
    return;
  }

  const events = loadEvents();
  const id = fields.id.value || cryptoId();
  const payload = { id, title, type, date, subject, start, end, desc, status, group };

  const idx = events.findIndex(ev => ev.id === id);
  if (idx >= 0) events[idx] = payload;
  else events.push(payload);

  saveEvents(events);
  closeModal();
  renderAll();
});

deleteBtn.addEventListener("click", () => {
  const id = fields.id.value;
  if (!id) return;
  const events = loadEvents().filter(ev => ev.id !== id);
  saveEvents(events);
  closeModal();
  renderAll();
});

function cryptoId() {
  if (window.crypto && crypto.getRandomValues) {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    return `${a[0].toString(16)}${a[1].toString(16)}`;
  }
  return String(Date.now());
}

// -------- Render all (ordem IMPORTANTE)
function renderAll() {
  renderWeekHeader();
  buildTimeRows();
  renderTodayList();

  // ✅ espera layout calcular antes de medir e posicionar
  requestAnimationFrame(() => {
    recalcGridMetrics();
    renderEvents();
  });
}

// resize
window.addEventListener("resize", () => {
  requestAnimationFrame(() => {
    recalcGridMetrics();
    renderEvents();
  });
});

// init
renderAll();