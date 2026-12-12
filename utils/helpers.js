// Shared helpers: categories, urgency scoring, due-date labels, streaks and levels.

// Every category is a different flower, so the garden is colourful and meaningful.
const CATEGORIES = {
  Study: { plant: 'Poppy', color: '#e0614a' },
  Assignment: { plant: 'Sunflower', color: '#f2a516' },
  Exam: { plant: 'Lavender', color: '#8a63c7' },
  Project: { plant: 'Bluebell', color: '#3b86c4' },
  Personal: { plant: 'Peony', color: '#d9619a' },
  Health: { plant: 'Daisy', color: '#43a56a' },
};
const CATEGORY_NAMES = Object.keys(CATEGORIES);
const PRIORITIES = ['Low', 'Medium', 'High'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];

const DAY = 24 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// "2025-03-14" (from <input type="date">) -> end of that local day, or null if invalid.
function parseDueDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d, 23, 59, 59);
  return date.getMonth() === m - 1 ? date : null;
}
const toInputDate = (d) => (d ? dayKey(new Date(d)) : '');

const isOverdue = (t, now = new Date()) => t.status !== 'Completed' && new Date(t.dueDate) < now;

function dueLabel(t, now = new Date()) {
  if (t.status === 'Completed') return 'Done';
  const diff = Math.round((startOfDay(new Date(t.dueDate)) - startOfDay(now)) / DAY);
  if (diff < 0) return `Overdue by ${-diff} day${diff === -1 ? '' : 's'}`;
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  return `Due in ${diff} days`;
}

// "Urgency heat": priority weight x how close the deadline is. Overdue work keeps heating up.
// This is what powers the "Focus Now" list on the dashboard.
const WEIGHT = { Low: 1, Medium: 2, High: 3 };
function urgency(t, now = new Date()) {
  if (t.status === 'Completed') return 0;
  const days = (new Date(t.dueDate) - now) / DAY;
  const time = days < 0 ? 10 + Math.min(5, -days) : 10 / (1 + days);
  return Math.round(WEIGHT[t.priority] * time * 10) / 10;
}

// Status IS the growth stage: Pending = seed, In Progress = sprout, Completed = bloom.
const STAGE = { Pending: 'seed', 'In Progress': 'sprout', Completed: 'bloom' };

function decorate(t, now = new Date()) {
  return {
    ...t,
    meta: {
      urgency: urgency(t, now),
      dueLabel: dueLabel(t, now),
      overdue: isOverdue(t, now),
      stage: STAGE[t.status] || 'seed',
      cat: CATEGORIES[t.category] || CATEGORIES.Study,
      dueInput: toInputDate(t.dueDate),
    },
  };
}

// Consecutive days (ending today, or yesterday) with at least one completed task.
function computeStreak(tasks, now = new Date()) {
  const days = new Set(tasks.filter((t) => t.completedAt).map((t) => dayKey(new Date(t.completedAt))));
  let cursor = startOfDay(now);
  if (!days.has(dayKey(cursor))) cursor = new Date(cursor.getTime() - DAY);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  return streak;
}

const LEVEL_TITLES = ['Seedling', 'Sprout', 'Sapling', 'Gardener', 'Botanist', 'Grove Keeper', 'Forest Sage'];

// XP: 10 per bloomed task + 1 per 5 minutes of focus ("watering").
function levelInfo(tasks) {
  const done = tasks.filter((t) => t.status === 'Completed').length;
  const focus = tasks.reduce((sum, t) => sum + (t.focusMinutes || 0), 0);
  const xp = done * 10 + Math.floor(focus / 5);
  const level = Math.floor(Math.sqrt(xp / 20)) + 1;
  const floor = 20 * (level - 1) ** 2;
  const next = 20 * level ** 2;
  return {
    xp,
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    pct: Math.round(((xp - floor) / (next - floor)) * 100),
    toNext: next - xp,
    focus,
    done,
  };
}

// Completed tasks per day for the last 7 days (oldest first).
function lastSevenDays(tasks, now = new Date()) {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = dayKey(d);
    out.push({
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      count: tasks.filter((t) => t.completedAt && dayKey(new Date(t.completedAt)) === key).length,
    });
  }
  return out;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const safeBack = (v, fallback) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : fallback);

module.exports = {
  CATEGORIES, CATEGORY_NAMES, PRIORITIES, STATUSES,
  parseDueDate, toInputDate, isOverdue, dueLabel, urgency, decorate,
  computeStreak, levelInfo, lastSevenDays, escapeRegex, str, safeBack,
};
