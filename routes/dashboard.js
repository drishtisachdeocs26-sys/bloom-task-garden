const router = require('express').Router();
const Task = require('../models/Task');
const { requireAuth } = require('../middleware/auth');
const h = require('../utils/helpers');

router.use(requireAuth);

router.get('/dashboard', async (req, res, next) => {
  try {
    const now = new Date();
    const raw = await Task.find({ user: req.session.user.id }).lean();
    const tasks = raw.map((t) => h.decorate(t, now));

    const count = (s) => tasks.filter((t) => t.status === s).length;
    const stats = {
      total: tasks.length,
      pending: count('Pending'),
      inProgress: count('In Progress'),
      completed: count('Completed'),
      overdue: tasks.filter((t) => t.meta.overdue).length,
    };
    stats.pct = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;

    const open = tasks.filter((t) => t.status !== 'Completed');
    const focusNow = [...open].sort((a, b) => b.meta.urgency - a.meta.urgency).slice(0, 3);
    const maxHeat = Math.max(1, ...focusNow.map((t) => t.meta.urgency));

    const weekAhead = now.getTime() + 7 * 24 * 60 * 60 * 1000;
    const upcoming = open
      .filter((t) => !t.meta.overdue && new Date(t.dueDate).getTime() <= weekAhead)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 5);

    const week = h.lastSevenDays(tasks, now);
    const hour = now.getHours();

    let mood = 'thriving';
    if (stats.overdue > 0) mood = 'a little thirsty';
    else if (!stats.total) mood = 'waiting for its first seed';

    res.render('dashboard', {
      title: 'Dashboard',
      greeting: hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening',
      mood,
      stats,
      focusNow,
      maxHeat,
      upcoming,
      week,
      weekMax: Math.max(1, ...week.map((d) => d.count)),
      streak: h.computeStreak(tasks, now),
      level: h.levelInfo(tasks),
      plants: [...tasks].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 18),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/garden', async (req, res, next) => {
  try {
    const now = new Date();
    const tasks = (await Task.find({ user: req.session.user.id }).sort({ dueDate: 1 }).lean()).map((t) => h.decorate(t, now));
    res.render('garden', {
      title: 'Garden',
      plants: tasks,
      streak: h.computeStreak(tasks, now),
      level: h.levelInfo(tasks),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
