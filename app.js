const STORAGE_KEY = 'habit-tracker-v1';
const DEFAULT_HABITS = [
  { id: 'water', name: 'Beber água' },
  { id: 'exercise', name: 'Exercício' },
  { id: 'study', name: 'Estudar' },
  { id: 'reading', name: 'Leitura' }
];

function getDateKey(date) {
  return date.toISOString().split('T')[0];
}

function getMonthDays(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1));
}

function createEmptyRecord(habits) {
  return {
    habits: Object.fromEntries(habits.map((habit) => [habit.id, false]))
  };
}

function ensureRecord(state, dateKey) {
  if (!state.records[dateKey]) {
    state.records[dateKey] = createEmptyRecord(state.habits);
  }

  state.habits.forEach((habit) => {
    if (state.records[dateKey].habits[habit.id] === undefined) {
      state.records[dateKey].habits[habit.id] = false;
    }
  });

  return state.records[dateKey];
}

function getCompletedCount(record, habits) {
  if (!record || !record.habits) {
    return 0;
  }

  return habits.reduce((count, habit) => count + (record.habits[habit.id] ? 1 : 0), 0);
}

function isDayComplete(record, habits) {
  return habits.length > 0 && getCompletedCount(record, habits) === habits.length;
}

function calculateStreak(referenceDateKey, records, habits) {
  if (!habits.length) {
    return 0;
  }

  let cursor = new Date(`${referenceDateKey}T12:00:00`);
  let streak = 0;

  while (true) {
    const key = getDateKey(cursor);
    const record = records[key] || { habits: {} };

    if (!isDayComplete(record, habits)) {
      break;
    }

    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function calculateBestStreak(records, habits) {
  if (!habits.length) {
    return 0;
  }

  const sortedDates = Object.keys(records).sort();
  if (!sortedDates.length) {
    return 0;
  }

  let bestStreak = 0;
  let currentStreak = 0;
  let previousDate = null;

  sortedDates.forEach((dateKey) => {
    const record = records[dateKey];
    if (!isDayComplete(record, habits)) {
      currentStreak = 0;
      previousDate = dateKey;
      return;
    }

    if (!previousDate) {
      currentStreak = 1;
    } else {
      const previous = new Date(`${previousDate}T12:00:00`);
      const current = new Date(`${dateKey}T12:00:00`);
      const diff = (current - previous) / (1000 * 60 * 60 * 24);
      currentStreak = diff === 1 ? currentStreak + 1 : 1;
    }

    bestStreak = Math.max(bestStreak, currentStreak);
    previousDate = dateKey;
  });

  return bestStreak;
}

function getCompletionRate(monthKey, records, habits) {
  if (!habits.length) {
    return 0;
  }

  const monthDates = Object.keys(records)
    .filter((dateKey) => dateKey.startsWith(monthKey))
    .sort();

  if (!monthDates.length) {
    return 0;
  }

  const completedDays = monthDates.filter((dateKey) => isDayComplete(records[dateKey], habits)).length;
  return Math.round((completedDays / monthDates.length) * 100);
}

function loadState() {
  const storage = typeof window !== 'undefined' ? window.localStorage : null;
  if (!storage) {
    return {
      habits: DEFAULT_HABITS.map((habit) => ({ ...habit })),
      records: {},
      viewDate: new Date()
    };
  }

  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) {
    return {
      habits: DEFAULT_HABITS.map((habit) => ({ ...habit })),
      records: {},
      viewDate: new Date()
    };
  }

  const parsed = JSON.parse(raw);
  return {
    habits: parsed.habits && parsed.habits.length ? parsed.habits : DEFAULT_HABITS.map((habit) => ({ ...habit })),
    records: parsed.records || {},
    viewDate: parsed.viewDate ? new Date(parsed.viewDate) : new Date()
  };
}

function saveState(state) {
  const storage = typeof window !== 'undefined' ? window.localStorage : null;
  if (!storage) {
    return;
  }

  storage.setItem(STORAGE_KEY, JSON.stringify({
    habits: state.habits,
    records: state.records,
    viewDate: state.viewDate.toISOString()
  }));
}

function createAppController() {
  const state = loadState();
  const todayKey = getDateKey(new Date());

  function renderSummary() {
    const currentStreakEl = document.getElementById('currentStreak');
    const bestStreakEl = document.getElementById('bestStreak');
    const completionRateEl = document.getElementById('completionRate');
    const todayLabelEl = document.getElementById('todayLabel');
    const monthKey = `${state.viewDate.getFullYear()}-${String(state.viewDate.getMonth() + 1).padStart(2, '0')}`;

    currentStreakEl.textContent = calculateStreak(todayKey, state.records, state.habits);
    bestStreakEl.textContent = calculateBestStreak(state.records, state.habits);
    completionRateEl.textContent = `${getCompletionRate(monthKey, state.records, state.habits)}%`;
    todayLabelEl.textContent = new Date().toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long'
    });
  }

  function renderHabits() {
    const habitList = document.getElementById('habitList');
    const todayRecord = ensureRecord(state, todayKey);
    habitList.innerHTML = '';

    state.habits.forEach((habit) => {
      const item = document.createElement('label');
      item.className = 'habit-item';
      item.innerHTML = `
        <input type="checkbox" data-habit-id="${habit.id}" ${todayRecord.habits[habit.id] ? 'checked' : ''}>
        <span>${habit.name}</span>
      `;
      habitList.appendChild(item);
    });
  }

  function renderCalendar() {
    const monthLabel = document.getElementById('monthLabel');
    const calendarGrid = document.getElementById('calendarGrid');
    const monthName = state.viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    monthLabel.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    const year = state.viewDate.getFullYear();
    const month = state.viewDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const leadingDays = (firstDay.getDay() + 6) % 7;
    const monthDays = getMonthDays(state.viewDate);
    const cells = [];

    for (let index = 0; index < leadingDays; index += 1) {
      cells.push(null);
    }

    monthDays.forEach((day) => {
      cells.push(day);
    });

    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    calendarGrid.innerHTML = '';
    cells.forEach((day) => {
      const cell = document.createElement('div');
      cell.className = 'calendar-day';

      if (!day) {
        cell.classList.add('muted');
        calendarGrid.appendChild(cell);
        return;
      }

      const dateKey = getDateKey(day);
      const record = state.records[dateKey] || { habits: {} };
      const completed = getCompletedCount(record, state.habits);
      const total = state.habits.length;
      const ratio = total ? completed / total : 0;
      const intensity = Math.max(0.2, 0.35 + ratio * 0.55);
      const isToday = dateKey === todayKey;
      const isComplete = total > 0 && completed === total;

      cell.classList.toggle('today', isToday);
      cell.classList.toggle('complete', isComplete);
      cell.style.background = isComplete
        ? 'linear-gradient(135deg, rgba(46, 204, 113, 0.22), rgba(46, 204, 113, 0.08))'
        : `linear-gradient(135deg, rgba(76, 175, 80, ${intensity * 0.16}), rgba(76, 175, 80, ${intensity * 0.05}))`;
      cell.innerHTML = `
        <strong>${day.getDate()}</strong>
        <span>${total ? `${completed}/${total}` : '—'}</span>
      `;
      calendarGrid.appendChild(cell);
    });
  }

  function render() {
    renderSummary();
    renderHabits();
    renderCalendar();
  }

  function handleHabitToggle(event) {
    const checkbox = event.target.closest('input[type="checkbox"]');
    if (!checkbox) {
      return;
    }

    const todayRecord = ensureRecord(state, todayKey);
    const habitId = checkbox.dataset.habitId;
    todayRecord.habits[habitId] = checkbox.checked;
    saveState(state);
    renderSummary();
    renderCalendar();
  }

  function handleNewHabit(event) {
    event.preventDefault();
    const input = document.getElementById('newHabitInput');
    const name = input.value.trim();
    if (!name) {
      return;
    }

    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const exists = state.habits.some((habit) => habit.id === id);

    if (exists) {
      input.value = '';
      return;
    }

    state.habits.push({ id, name });
    ensureRecord(state, todayKey);
    saveState(state);
    input.value = '';
    render();
  }

  function resetToday() {
    const todayRecord = ensureRecord(state, todayKey);
    Object.keys(todayRecord.habits).forEach((habitId) => {
      todayRecord.habits[habitId] = false;
    });
    saveState(state);
    render();
  }

  function changeMonth(step) {
    state.viewDate.setMonth(state.viewDate.getMonth() + step);
    render();
  }

  function bindEvents() {
    document.getElementById('habitList').addEventListener('change', handleHabitToggle);
    document.getElementById('habitForm').addEventListener('submit', handleNewHabit);
    document.getElementById('resetDayBtn').addEventListener('click', resetToday);
    document.getElementById('prevMonthBtn').addEventListener('click', () => changeMonth(-1));
    document.getElementById('nextMonthBtn').addEventListener('click', () => changeMonth(1));
  }

  return {
    init() {
      bindEvents();
      render();
      saveState(state);
    }
  };
}

function initializeApp() {
  const controller = createAppController();
  controller.init();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', initializeApp);
}

if (typeof module !== 'undefined') {
  module.exports = {
    calculateStreak,
    calculateBestStreak,
    getCompletionRate,
    getMonthDays
  };
}
