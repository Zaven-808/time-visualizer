const STORE_KEY = "daily-atlas-v1";
const TIMER_MODES = {
  focus: { label: "专注", seconds: 25 * 60 },
  short: { label: "短休息", seconds: 5 * 60 },
  long: { label: "长休息", seconds: 15 * 60 }
};

const QUICK_TEMPLATES = {
  study: { activityId: "study", title: "精读", minutes: 60, note: "深度学习" },
  exercise: { activityId: "exercise", title: "运动", minutes: 45, note: "保持状态" },
  entertainment: { activityId: "entertainment", title: "娱乐", minutes: 90, note: "放松一下" },
  rest: { activityId: "rest", title: "休息", minutes: 30, note: "恢复精力" }
};

const DEFAULT_ACTIVITIES = [
  { id: "study", name: "学习", color: "#2f6fed", locked: true },
  { id: "exercise", name: "运动", color: "#20a36b", locked: true },
  { id: "entertainment", name: "娱乐", color: "#f06449", locked: true },
  { id: "work", name: "工作", color: "#7b61ff", locked: true },
  { id: "meal", name: "饮食", color: "#f2a33a", locked: true },
  { id: "rest", name: "休息", color: "#0d9488", locked: true },
  { id: "chores", name: "杂务", color: "#6b7280", locked: true }
];

const defaultState = {
  activities: DEFAULT_ACTIVITIES,
  days: {},
  timer: {
    mode: "focus",
    totalSeconds: TIMER_MODES.focus.seconds,
    remainingSeconds: TIMER_MODES.focus.seconds,
    running: false,
    activityId: "study",
    title: "番茄专注",
    startedAt: null,
    sessionStart: null
  }
};

const els = {
  previousDay: document.querySelector("#previous-day"),
  nextDay: document.querySelector("#next-day"),
  todayButton: document.querySelector("#today-button"),
  datePicker: document.querySelector("#date-picker"),
  todayTotal: document.querySelector("#today-total"),
  todayActivities: document.querySelector("#today-activities"),
  todoProgress: document.querySelector("#todo-progress"),
  longestBlock: document.querySelector("#longest-block"),
  dailyInsights: document.querySelector("#daily-insights"),
  activityList: document.querySelector("#activity-list"),
  activityForm: document.querySelector("#activity-form"),
  activityName: document.querySelector("#activity-name"),
  activityColor: document.querySelector("#activity-color"),
  exportData: document.querySelector("#export-data"),
  importData: document.querySelector("#import-data"),
  importFile: document.querySelector("#import-file"),
  clearDay: document.querySelector("#clear-day"),
  blockForm: document.querySelector("#block-form"),
  blockActivity: document.querySelector("#block-activity"),
  blockTitle: document.querySelector("#block-title"),
  blockStart: document.querySelector("#block-start"),
  blockEnd: document.querySelector("#block-end"),
  blockNote: document.querySelector("#block-note"),
  blockSubmit: document.querySelector("#block-form button[type='submit']"),
  quickTemplates: document.querySelector(".quick-templates"),
  timelineDate: document.querySelector("#timeline-date"),
  timelineRuler: document.querySelector("#timeline-ruler"),
  timelineCanvas: document.querySelector("#timeline-canvas"),
  previousWeek: document.querySelector("#previous-week"),
  nextWeek: document.querySelector("#next-week"),
  thisWeek: document.querySelector("#this-week"),
  weekRange: document.querySelector("#week-range"),
  weekDays: document.querySelector("#week-days"),
  activityTotals: document.querySelector("#activity-totals"),
  todoForm: document.querySelector("#todo-form"),
  todoInput: document.querySelector("#todo-input"),
  todoList: document.querySelector("#todo-list"),
  copyYesterday: document.querySelector("#copy-yesterday"),
  modeRow: document.querySelector(".mode-row"),
  pomodoroDisplay: document.querySelector("#pomodoro-display"),
  pomodoroActivity: document.querySelector("#pomodoro-activity"),
  pomodoroTitle: document.querySelector("#pomodoro-title-input"),
  timerStart: document.querySelector("#timer-start"),
  timerPause: document.querySelector("#timer-pause"),
  timerReset: document.querySelector("#timer-reset"),
  timerLog: document.querySelector("#timer-log"),
  timerStatus: document.querySelector("#timer-status"),
  toast: document.querySelector("#toast")
};

let state = loadState();
let selectedDate = formatDate(new Date());
let weekAnchor = selectedDate;
let timerInterval = null;
let toastTimeout = null;
let editingBlockId = null;

function loadState() {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    const parsed = saved ? JSON.parse(saved) : {};
    const merged = {
      ...clone(defaultState),
      ...parsed,
      activities: Array.isArray(parsed.activities)
        ? parsed.activities
        : clone(DEFAULT_ACTIVITIES),
      days: parsed.days && typeof parsed.days === "object" ? parsed.days : {},
      timer: {
        ...clone(defaultState.timer),
        ...(parsed.timer || {})
      }
    };
    if (!merged.activities.length) merged.activities = clone(DEFAULT_ACTIVITIES);
    return merged;
  } catch {
    return clone(defaultState);
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function id(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function shiftDate(value, days) {
  const date = parseDate(value);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

function getDay(value = selectedDate) {
  if (!state.days[value]) {
    state.days[value] = { blocks: [], todos: [] };
  }
  const day = state.days[value];
  if (!Array.isArray(day.blocks)) day.blocks = [];
  if (!Array.isArray(day.todos)) day.todos = [];
  return day;
}

function getActivity(activityId) {
  return (
    state.activities.find((activity) => activity.id === activityId) ||
    state.activities[0]
  );
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(minutes) {
  const safe = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function durationOf(block) {
  return Math.max(0, timeToMinutes(block.end) - timeToMinutes(block.start));
}

function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins ? `${hours} 小时 ${mins} 分` : `${hours} 小时`;
}

function formatShortDuration(minutes) {
  if (!minutes) return "0m";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours ? `${hours}h${mins ? ` ${mins}m` : ""}` : `${mins}m`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render() {
  els.datePicker.value = selectedDate;
  els.timelineDate.textContent = readableDate(selectedDate);
  renderActivityControls();
  renderActivitySelects();
  renderSummary();
  renderTimeline();
  renderWeek();
  renderTodos();
  renderTimer();
  saveState();
}

function readableDate(value) {
  const date = parseDate(value);
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(date);
}

function renderSummary() {
  const day = getDay();
  const total = day.blocks.reduce((sum, block) => sum + durationOf(block), 0);
  const activeTypes = new Set(day.blocks.map((block) => block.activityId));
  const doneTodos = day.todos.filter((todo) => todo.done).length;
  const longest = day.blocks.reduce(
    (best, block) => (durationOf(block) > durationOf(best) ? block : best),
    { start: "00:00", end: "00:00" }
  );

  els.todayTotal.textContent = formatDuration(total);
  els.todayActivities.textContent = activeTypes.size;
  els.todoProgress.textContent = `${doneTodos}/${day.todos.length}`;
  els.longestBlock.textContent = formatDuration(durationOf(longest));
  renderDailyInsights(day, total, doneTodos);
}

function renderDailyInsights(day, total, doneTodos) {
  if (!day.blocks.length && !day.todos.length) {
    els.dailyInsights.innerHTML = `<div class="empty-state">今天还很干净，先记录第一个时段。</div>`;
    return;
  }

  const top = topActivity(day);
  const gap = largestGap(day.blocks);
  const focusCount = day.blocks.filter((block) => block.note === TIMER_MODES.focus.label).length;
  const todoRate = day.todos.length ? Math.round((doneTodos / day.todos.length) * 100) : 0;
  const topActivityInfo = top ? getActivity(top.activityId) : null;

  const rows = [
    {
      label: "主活动",
      value: topActivityInfo
        ? `${topActivityInfo.name} · ${formatShortDuration(top.minutes)}`
        : "暂无",
      width: total ? (top.minutes / total) * 100 : 0,
      color: topActivityInfo ? topActivityInfo.color : "#aeb9ae"
    },
    {
      label: "最长空档",
      value: gap.minutes ? `${gap.start}-${gap.end} · ${formatShortDuration(gap.minutes)}` : "暂无",
      width: (gap.minutes / 1440) * 100,
      color: "#6b7280"
    },
    {
      label: "番茄",
      value: `${focusCount} 个专注段`,
      width: Math.min(100, focusCount * 25),
      color: "#d64231"
    },
    {
      label: "待办",
      value: day.todos.length ? `${todoRate}% 完成` : "暂无",
      width: todoRate,
      color: "#2563eb"
    }
  ];

  els.dailyInsights.innerHTML = rows
    .map(
      (row) => `
        <div class="insight-row">
          <span>${row.label}</span>
          <strong>${escapeHtml(row.value)}</strong>
          <span class="insight-meter" aria-hidden="true">
            <span style="--meter-width:${Math.max(2, row.width)}%;--meter-color:${row.color}"></span>
          </span>
        </div>
      `
    )
    .join("");
}

function topActivity(day) {
  const totals = {};
  day.blocks.forEach((block) => {
    totals[block.activityId] = (totals[block.activityId] || 0) + durationOf(block);
  });
  return Object.entries(totals)
    .map(([activityId, minutes]) => ({ activityId, minutes }))
    .sort((left, right) => right.minutes - left.minutes)[0];
}

function largestGap(blocks) {
  const sorted = [...blocks]
    .filter((block) => durationOf(block) > 0)
    .sort((left, right) => timeToMinutes(left.start) - timeToMinutes(right.start));
  let cursor = 0;
  let best = { start: "00:00", end: "00:00", minutes: 0 };

  sorted.forEach((block) => {
    const start = timeToMinutes(block.start);
    if (start > cursor && start - cursor > best.minutes) {
      best = { start: minutesToTime(cursor), end: block.start, minutes: start - cursor };
    }
    cursor = Math.max(cursor, timeToMinutes(block.end));
  });

  if (1440 - cursor > best.minutes) {
    best = { start: minutesToTime(cursor), end: "24:00", minutes: 1440 - cursor };
  }

  return best;
}

function renderActivityControls() {
  els.activityList.innerHTML = state.activities
    .map((activity) => {
      const removeButton = activity.locked
        ? ""
        : `<button type="button" class="danger" data-action="delete-activity" title="删除活动">×</button>`;
      return `
        <div class="activity-row" data-activity="${activity.id}">
          <input type="color" value="${activity.color}" aria-label="${escapeHtml(
            activity.name
          )}颜色" />
          <input type="text" maxlength="12" value="${escapeHtml(activity.name)}" aria-label="活动名称" />
          ${removeButton}
        </div>
      `;
    })
    .join("");
}

function renderActivitySelects() {
  const options = state.activities
    .map(
      (activity) =>
        `<option value="${activity.id}">${escapeHtml(activity.name)}</option>`
    )
    .join("");

  [els.blockActivity, els.pomodoroActivity].forEach((select) => {
    const previous = select.value || state.timer.activityId;
    select.innerHTML = options;
    select.value = state.activities.some((activity) => activity.id === previous)
      ? previous
      : state.activities[0].id;
  });
}

function renderTimeline() {
  const day = getDay();
  const blocks = [...day.blocks].sort(
    (left, right) => timeToMinutes(left.start) - timeToMinutes(right.start)
  );
  const laneInfo = calculateLanes(blocks);
  const now = new Date();
  const nowLine =
    selectedDate === formatDate(now)
      ? `<div class="now-line" style="top:${(minutesSinceMidnight(now) / 1440) * 100}%"></div>`
      : "";

  els.timelineRuler.innerHTML = Array.from({ length: 25 }, (_, hour) => {
    const top = (hour / 24) * 100;
    return `<span class="hour-label" style="top:${top}%">${String(hour).padStart(
      2,
      "0"
    )}:00</span>`;
  }).join("");

  if (!blocks.length) {
    els.timelineCanvas.innerHTML = `
      <div class="empty-state" style="position:absolute;top:18px;left:18px;">暂无时段</div>
      ${nowLine}
    `;
    return;
  }

  const blockMarkup = blocks
    .map((block) => {
      const activity = getActivity(block.activityId);
      const start = timeToMinutes(block.start);
      const duration = durationOf(block);
      const lane = laneInfo.get(block.id) || { index: 0, count: 1 };
      const width = `calc(${100 / lane.count}% - 18px)`;
      const left = `calc(${(lane.index / lane.count) * 100}% + 10px)`;
      const note = block.note ? `<small>${escapeHtml(block.note)}</small>` : "";
      return `
        <article
          class="time-block"
          data-block="${block.id}"
          style="--block-color:${activity.color}; top:${(start / 1440) * 100}%; height:${Math.max(
            2.3,
            (duration / 1440) * 100
          )}%; left:${left}; width:${width};"
          title="${escapeHtml(activity.name)} · ${block.start}-${block.end}"
        >
          <strong>${escapeHtml(block.title)}</strong>
          <span>${escapeHtml(activity.name)} · ${block.start}-${block.end} · ${formatShortDuration(
            duration
          )}</span>
          ${note}
          <span class="block-actions">
            <button type="button" data-action="edit-block" title="编辑">✎</button>
            <button type="button" data-action="delete-block" title="删除">×</button>
          </span>
        </article>
      `;
    })
    .join("");

  els.timelineCanvas.innerHTML = `${blockMarkup}${nowLine}`;
}

function calculateLanes(blocks) {
  const lanes = [];
  const laneInfo = new Map();
  blocks.forEach((block) => {
    const start = timeToMinutes(block.start);
    const end = timeToMinutes(block.end);
    let index = lanes.findIndex((laneEnd) => laneEnd <= start);
    if (index === -1) {
      index = lanes.length;
      lanes.push(end);
    } else {
      lanes[index] = end;
    }
    laneInfo.set(block.id, { index, count: Math.max(lanes.length, 1) });
  });
  const count = Math.max(lanes.length, 1);
  laneInfo.forEach((info) => {
    info.count = count;
  });
  return laneInfo;
}

function minutesSinceMidnight(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function renderWeek() {
  const dates = weekDates(weekAnchor);
  const totals = calculateWeekTotals(dates);
  const weekTotal = Object.values(totals.byActivity).reduce(
    (sum, minutes) => sum + minutes,
    0
  );

  els.weekRange.textContent = `${dates[0].slice(5)} 至 ${dates[6].slice(
    5
  )} · ${formatDuration(weekTotal)}`;

  const maxDay = Math.max(...Object.values(totals.byDay), 1);
  els.weekDays.innerHTML = dates
    .map((dateValue) => {
      const dayTotals = totals.detailByDay[dateValue] || {};
      const dateTotal = totals.byDay[dateValue] || 0;
      const segments = Object.entries(dayTotals)
        .filter(([, minutes]) => minutes > 0)
        .map(([activityId, minutes]) => {
          const activity = getActivity(activityId);
          return `<span class="stacked-segment" title="${escapeHtml(
            activity.name
          )} ${formatDuration(minutes)}" style="width:${(minutes / maxDay) * 100}%; background:${activity.color};"></span>`;
        })
        .join("");
      return `
        <div class="week-day">
          <time>${weekdayLabel(dateValue)}</time>
          <div class="stacked-bar">${segments}</div>
          <strong>${formatShortDuration(dateTotal)}</strong>
        </div>
      `;
    })
    .join("");

  const entries = Object.entries(totals.byActivity)
    .filter(([, minutes]) => minutes > 0)
    .sort((a, b) => b[1] - a[1]);
  const maxActivity = Math.max(...entries.map(([, minutes]) => minutes), 1);
  els.activityTotals.innerHTML = entries.length
    ? entries
        .map(([activityId, minutes]) => {
          const activity = getActivity(activityId);
          return `
            <div class="total-row">
              <span class="total-label">
                <span class="swatch" style="--swatch-color:${activity.color}"></span>
                ${escapeHtml(activity.name)}
              </span>
              <span class="total-bar-track">
                <span class="total-bar" style="display:block;width:${(minutes / maxActivity) * 100}%;--bar-color:${activity.color}"></span>
              </span>
              <span class="total-minutes">${formatShortDuration(minutes)}</span>
            </div>
          `;
        })
        .join("")
    : `<div class="empty-state">本周暂无记录</div>`;
}

function weekDates(anchor) {
  const date = parseDate(anchor);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return Array.from({ length: 7 }, (_, index) => {
    const copy = new Date(date);
    copy.setDate(date.getDate() + index);
    return formatDate(copy);
  });
}

function calculateWeekTotals(dates) {
  const byActivity = {};
  const byDay = {};
  const detailByDay = {};

  dates.forEach((dateValue) => {
    const day = state.days[dateValue] || { blocks: [], todos: [] };
    detailByDay[dateValue] = {};
    byDay[dateValue] = 0;
    day.blocks.forEach((block) => {
      const duration = durationOf(block);
      byActivity[block.activityId] = (byActivity[block.activityId] || 0) + duration;
      byDay[dateValue] += duration;
      detailByDay[dateValue][block.activityId] =
        (detailByDay[dateValue][block.activityId] || 0) + duration;
    });
  });

  return { byActivity, byDay, detailByDay };
}

function weekdayLabel(value) {
  const date = parseDate(value);
  const names = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return `${names[date.getDay()]} ${value.slice(5)}`;
}

function renderTodos() {
  const todos = getDay().todos;
  els.todoList.innerHTML = todos.length
    ? todos
        .map(
          (todo) => `
            <label class="todo-item ${todo.done ? "done" : ""}" data-todo="${todo.id}">
              <input type="checkbox" ${todo.done ? "checked" : ""} />
              <span>${escapeHtml(todo.text)}</span>
              <button type="button" data-action="delete-todo" title="删除">×</button>
            </label>
          `
        )
        .join("")
    : `<div class="empty-state">暂无待办</div>`;
}

function renderTimer() {
  const mode = TIMER_MODES[state.timer.mode] || TIMER_MODES.focus;
  els.pomodoroDisplay.textContent = secondsToClock(state.timer.remainingSeconds);
  els.pomodoroActivity.value = state.activities.some(
    (activity) => activity.id === state.timer.activityId
  )
    ? state.timer.activityId
    : state.activities[0].id;
  els.pomodoroTitle.value = state.timer.title || mode.label;
  els.modeRow.querySelectorAll("[data-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === state.timer.mode);
  });
  els.timerStatus.textContent = state.timer.running
    ? `${mode.label}进行中。`
    : state.timer.remainingSeconds === state.timer.totalSeconds
      ? "准备开始。"
      : "已暂停。";
  document.title = state.timer.running
    ? `${secondsToClock(state.timer.remainingSeconds)} · 时间可视化工作台`
    : "时间可视化工作台";
}

function secondsToClock(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function setTimerMode(modeName) {
  const mode = TIMER_MODES[modeName] || TIMER_MODES.focus;
  stopTimer();
  state.timer.mode = modeName;
  state.timer.totalSeconds = mode.seconds;
  state.timer.remainingSeconds = mode.seconds;
  state.timer.startedAt = null;
  state.timer.sessionStart = null;
  saveState();
  renderTimer();
}

function startTimer() {
  if (state.timer.running) return;
  state.timer.running = true;
  state.timer.startedAt = Date.now();
  if (!state.timer.sessionStart) state.timer.sessionStart = new Date().toISOString();
  state.timer.activityId = els.pomodoroActivity.value;
  state.timer.title = els.pomodoroTitle.value.trim() || TIMER_MODES[state.timer.mode].label;
  saveState();
  timerInterval = setInterval(tickTimer, 1000);
  renderTimer();
}

function pauseTimer() {
  syncTimerFromClock();
  state.timer.running = false;
  state.timer.startedAt = null;
  stopTimer();
  saveState();
  renderTimer();
}

function resetTimer() {
  const mode = TIMER_MODES[state.timer.mode] || TIMER_MODES.focus;
  state.timer.running = false;
  state.timer.totalSeconds = mode.seconds;
  state.timer.remainingSeconds = mode.seconds;
  state.timer.startedAt = null;
  state.timer.sessionStart = null;
  stopTimer();
  saveState();
  renderTimer();
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function tickTimer() {
  if (!state.timer.running) return;
  syncTimerFromClock();

  if (state.timer.remainingSeconds <= 0) {
    state.timer.remainingSeconds = 0;
    state.timer.running = false;
    stopTimer();
    logPomodoroSession(state.timer.totalSeconds);
    showToast("番茄钟已完成并记入时间轴。");
    resetTimer();
    render();
    return;
  }

  saveState();
  renderTimer();
}

function syncTimerFromClock() {
  if (!state.timer.running || !state.timer.startedAt) return;
  const elapsed = Math.floor((Date.now() - state.timer.startedAt) / 1000);
  if (elapsed <= 0) return;
  state.timer.remainingSeconds = Math.max(0, state.timer.remainingSeconds - elapsed);
  state.timer.startedAt += elapsed * 1000;
}

function logPomodoroSession(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const end = new Date();
  const start = state.timer.sessionStart
    ? new Date(state.timer.sessionStart)
    : new Date(end.getTime() - minutes * 60000);
  const dateValue = formatDate(start);
  const startMinutes = Math.min(1438, minutesSinceMidnight(start));
  const endMinutes = Math.max(startMinutes + 1, Math.min(1439, startMinutes + minutes));
  const day = getDay(dateValue);

  day.blocks.push({
    id: id("block"),
    activityId: state.timer.activityId,
    title: state.timer.title || TIMER_MODES[state.timer.mode].label,
    start: minutesToTime(startMinutes),
    end: minutesToTime(endMinutes),
    note: TIMER_MODES[state.timer.mode].label,
    createdAt: new Date().toISOString()
  });
}

function finishTimerManually() {
  syncTimerFromClock();
  const used = state.timer.totalSeconds - state.timer.remainingSeconds;
  if (used < 60) {
    showToast("不足 1 分钟，暂不记入。");
    return;
  }
  state.timer.running = false;
  stopTimer();
  logPomodoroSession(used);
  showToast(`已记入 ${formatDuration(Math.round(used / 60))}。`);
  resetTimer();
  render();
}

function addBlock(event) {
  event.preventDefault();
  const start = els.blockStart.value;
  const end = els.blockEnd.value;
  if (timeToMinutes(end) <= timeToMinutes(start)) {
    showToast("结束时间需要晚于开始时间。");
    return;
  }

  const day = getDay();
  const payload = {
    id: id("block"),
    activityId: els.blockActivity.value,
    title: els.blockTitle.value.trim(),
    start,
    end,
    note: els.blockNote.value.trim(),
    createdAt: new Date().toISOString()
  };

  if (editingBlockId) {
    const existing = day.blocks.find((block) => block.id === editingBlockId);
    if (existing) {
      Object.assign(existing, {
        activityId: payload.activityId,
        title: payload.title,
        start: payload.start,
        end: payload.end,
        note: payload.note
      });
    } else {
      day.blocks.push(payload);
    }
    editingBlockId = null;
    els.blockSubmit.textContent = "记录";
  } else {
    day.blocks.push(payload);
  }

  const nextStart = end;
  const nextEnd = minutesToTime(Math.min(1439, timeToMinutes(end) + 60));
  els.blockTitle.value = "";
  els.blockNote.value = "";
  els.blockStart.value = nextStart;
  els.blockEnd.value = nextEnd === nextStart ? "23:59" : nextEnd;
  showToast("时段已记录。");
  render();
}

function editBlock(blockId) {
  const day = getDay();
  const block = day.blocks.find((item) => item.id === blockId);
  if (!block) return;
  editingBlockId = blockId;
  els.blockActivity.value = block.activityId;
  els.blockTitle.value = block.title;
  els.blockStart.value = block.start;
  els.blockEnd.value = block.end;
  els.blockNote.value = block.note || "";
  els.blockSubmit.textContent = "更新";
  showToast("已载入表单，修改后重新记录。");
}

function deleteBlock(blockId) {
  const day = getDay();
  day.blocks = day.blocks.filter((block) => block.id !== blockId);
  showToast("时段已删除。");
  render();
}

function addTodo(event) {
  event.preventDefault();
  const text = els.todoInput.value.trim();
  if (!text) return;
  getDay().todos.push({ id: id("todo"), text, done: false });
  els.todoInput.value = "";
  render();
}

function addActivity(event) {
  event.preventDefault();
  const name = els.activityName.value.trim();
  if (!name) return;
  state.activities.push({
    id: id("activity"),
    name,
    color: els.activityColor.value,
    locked: false
  });
  els.activityName.value = "";
  render();
}

function exportData() {
  const payload = {
    exportedAt: new Date().toISOString(),
    state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "daily-atlas-data.json";
  link.click();
  URL.revokeObjectURL(url);
  showToast("数据已导出。");
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const parsed = JSON.parse(reader.result);
      state = normalizeImportedState(parsed);
      selectedDate = formatDate(new Date());
      weekAnchor = selectedDate;
      editingBlockId = null;
      stopTimer();
      render();
      showToast("数据已导入。");
    } catch {
      showToast("导入失败，请选择 Daily Atlas 导出的 JSON。");
    } finally {
      els.importFile.value = "";
    }
  });
  reader.readAsText(file);
}

function normalizeImportedState(payload) {
  const source = payload && payload.state ? payload.state : payload;
  if (!source || typeof source !== "object") throw new Error("Invalid state");
  if (!Array.isArray(source.activities)) throw new Error("Missing activities");
  if (!source.days || typeof source.days !== "object") throw new Error("Missing days");

  const activities = source.activities
    .filter((activity) => activity && activity.id && activity.name && activity.color)
    .map((activity) => ({
      id: String(activity.id),
      name: String(activity.name).slice(0, 12),
      color: String(activity.color),
      locked: Boolean(activity.locked)
    }));
  if (!activities.length) throw new Error("No activities");

  const days = {};
  Object.entries(source.days).forEach(([dateValue, day]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || !day) return;
    days[dateValue] = {
      blocks: Array.isArray(day.blocks)
        ? day.blocks
            .filter((block) => isValidBlock(block, activities))
            .map((block) => ({
              id: block.id || id("block"),
              activityId: block.activityId,
              title: String(block.title || "未命名").slice(0, 28),
              start: block.start,
              end: block.end,
              note: String(block.note || "").slice(0, 60),
              createdAt: block.createdAt || new Date().toISOString()
            }))
        : [],
      todos: Array.isArray(day.todos)
        ? day.todos
            .filter((todo) => todo && todo.text)
            .map((todo) => ({
              id: todo.id || id("todo"),
              text: String(todo.text).slice(0, 40),
              done: Boolean(todo.done)
            }))
        : []
    };
  });

  return {
    activities,
    days,
    timer: {
      ...clone(defaultState.timer),
      ...(source.timer || {}),
      running: false,
      startedAt: null
    }
  };
}

function isValidBlock(block, activities) {
  if (!block || !block.activityId || !block.start || !block.end) return false;
  const hasActivity = activities.some((activity) => activity.id === block.activityId);
  return (
    hasActivity &&
    isValidTime(block.start) &&
    isValidTime(block.end) &&
    timeToMinutes(block.end) > timeToMinutes(block.start)
  );
}

function isValidTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) || value === "24:00";
}

function applyQuickTemplate(templateId) {
  const template = QUICK_TEMPLATES[templateId];
  if (!template) return;
  const activity = state.activities.some((item) => item.id === template.activityId)
    ? template.activityId
    : state.activities[0].id;
  const startMinutes = Math.min(
    1438,
    timeToMinutes(els.blockStart.value || minutesToTime(minutesSinceMidnight(new Date())))
  );
  const endMinutes = Math.min(1439, startMinutes + template.minutes);

  els.blockActivity.value = activity;
  els.blockTitle.value = template.title;
  els.blockStart.value = minutesToTime(startMinutes);
  els.blockEnd.value = minutesToTime(endMinutes);
  els.blockNote.value = template.note;
  showToast("模板已填入表单。");
}

function copyYesterdayTodos() {
  const yesterday = state.days[shiftDate(selectedDate, -1)];
  const source = yesterday && Array.isArray(yesterday.todos) ? yesterday.todos : [];
  if (!source.length) {
    showToast("昨天没有可复制的待办。");
    return;
  }

  const day = getDay();
  source.forEach((todo) => {
    day.todos.push({
      id: id("todo"),
      text: todo.text,
      done: false
    });
  });
  render();
  showToast(`已复制 ${source.length} 条待办。`);
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    els.toast.classList.remove("show");
  }, 2400);
}

function wireEvents() {
  els.previousDay.addEventListener("click", () => {
    selectedDate = shiftDate(selectedDate, -1);
    weekAnchor = selectedDate;
    render();
  });

  els.nextDay.addEventListener("click", () => {
    selectedDate = shiftDate(selectedDate, 1);
    weekAnchor = selectedDate;
    render();
  });

  els.todayButton.addEventListener("click", () => {
    selectedDate = formatDate(new Date());
    weekAnchor = selectedDate;
    render();
  });

  els.datePicker.addEventListener("change", () => {
    selectedDate = els.datePicker.value;
    weekAnchor = selectedDate;
    render();
  });

  els.blockForm.addEventListener("submit", addBlock);
  els.todoForm.addEventListener("submit", addTodo);
  els.activityForm.addEventListener("submit", addActivity);
  els.exportData.addEventListener("click", exportData);
  els.importData.addEventListener("click", () => els.importFile.click());
  els.importFile.addEventListener("change", importData);
  els.copyYesterday.addEventListener("click", copyYesterdayTodos);

  els.quickTemplates.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-template]");
    if (!button) return;
    applyQuickTemplate(button.dataset.template);
  });

  els.clearDay.addEventListener("click", () => {
    if (!confirm("确定清空当天的时间轴和 Todo 吗？")) return;
    state.days[selectedDate] = { blocks: [], todos: [] };
    render();
    showToast("当天已清空。");
  });

  els.timelineCanvas.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const block = button.closest(".time-block");
    if (!block) return;
    if (button.dataset.action === "edit-block") editBlock(block.dataset.block);
    if (button.dataset.action === "delete-block") deleteBlock(block.dataset.block);
  });

  els.todoList.addEventListener("change", (event) => {
    const item = event.target.closest(".todo-item");
    if (!item) return;
    const todo = getDay().todos.find((entry) => entry.id === item.dataset.todo);
    if (!todo) return;
    todo.done = item.querySelector('input[type="checkbox"]').checked;
    render();
  });

  els.todoList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-todo']");
    if (!button) return;
    const item = button.closest(".todo-item");
    getDay().todos = getDay().todos.filter((todo) => todo.id !== item.dataset.todo);
    render();
  });

  els.activityList.addEventListener("input", (event) => {
    const row = event.target.closest(".activity-row");
    if (!row) return;
    const activity = getActivity(row.dataset.activity);
    if (event.target.type === "color") activity.color = event.target.value;
    if (event.target.type === "text") {
      activity.name = event.target.value.trim() || activity.name;
    }
    renderActivitySelects();
    renderSummary();
    renderTimeline();
    renderWeek();
    saveState();
  });

  els.activityList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-activity']");
    if (!button) return;
    const activityId = button.closest(".activity-row").dataset.activity;
    const fallback = state.activities[0].id;
    state.activities = state.activities.filter((activity) => activity.id !== activityId);
    Object.values(state.days).forEach((day) => {
      day.blocks.forEach((block) => {
        if (block.activityId === activityId) block.activityId = fallback;
      });
    });
    if (state.timer.activityId === activityId) state.timer.activityId = fallback;
    render();
  });

  els.previousWeek.addEventListener("click", () => {
    weekAnchor = shiftDate(weekAnchor, -7);
    renderWeek();
    saveState();
  });

  els.nextWeek.addEventListener("click", () => {
    weekAnchor = shiftDate(weekAnchor, 7);
    renderWeek();
    saveState();
  });

  els.thisWeek.addEventListener("click", () => {
    weekAnchor = formatDate(new Date());
    renderWeek();
    saveState();
  });

  els.modeRow.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-mode]");
    if (button) setTimerMode(button.dataset.mode);
  });

  els.pomodoroActivity.addEventListener("change", () => {
    state.timer.activityId = els.pomodoroActivity.value;
    saveState();
  });

  els.pomodoroTitle.addEventListener("input", () => {
    state.timer.title = els.pomodoroTitle.value;
    saveState();
  });

  els.timerStart.addEventListener("click", startTimer);
  els.timerPause.addEventListener("click", pauseTimer);
  els.timerReset.addEventListener("click", resetTimer);
  els.timerLog.addEventListener("click", finishTimerManually);
}

function boot() {
  if (state.timer.running) {
    state.timer.running = false;
    state.timer.startedAt = null;
  }
  els.datePicker.value = selectedDate;
  wireEvents();
  render();
  setInterval(renderTimeline, 60000);
}

boot();
