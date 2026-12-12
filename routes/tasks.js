const router = require('express').Router();
const mongoose = require('mongoose');
const Task = require('../models/Task');
const { requireAuth } = require('../middleware/auth');
const h = require('../utils/helpers');

router.use(requireAuth);

// Reject malformed ids before they ever reach MongoDB.
router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return res.status(404).render('error', { title: 'Not found', code: 404, message: 'That plant is not in your garden.' });
  next();
});

// A student can only ever load their own tasks.
const findOwn = (req) => Task.findOne({ _id: req.params.id, user: req.session.user.id });

function readForm(body) {
  const errors = [];
  const data = {
    title: h.str(body.title),
    description: h.str(body.description),
    category: h.str(body.category),
    priority: h.str(body.priority),
  };
  if (!data.title || data.title.length > 120) errors.push('Title is required (max 120 characters).');
  if (data.description.length > 1000) errors.push('Description can be at most 1000 characters.');
  if (!h.CATEGORY_NAMES.includes(data.category)) errors.push('Choose a valid category.');
  if (!h.PRIORITIES.includes(data.priority)) errors.push('Choose a valid priority.');
  data.dueDate = h.parseDueDate(h.str(body.dueDate));
  if (!data.dueDate) errors.push('Choose a valid due date.');
  if (body.status !== undefined) {
    data.status = h.str(body.status);
    if (!h.STATUSES.includes(data.status)) errors.push('Choose a valid status.');
  }
  return { errors, data };
}

function applyStatus(task, status) {
  if (status === task.status) return;
  task.status = status;
  task.completedAt = status === 'Completed' ? new Date() : undefined;
}

// ---- Search & filter -------------------------------------------------------
router.get('/', async (req, res, next) => {
  try {
    const q = h.str(req.query.q).slice(0, 60);
    const category = h.str(req.query.category);
    const priority = h.str(req.query.priority);
    const status = h.str(req.query.status);
    const sort = ['due', 'urgent', 'newest'].includes(req.query.sort) ? req.query.sort : 'due';

    const filter = { user: req.session.user.id };
    if (q) filter.title = { $regex: h.escapeRegex(q), $options: 'i' };
    if (h.CATEGORY_NAMES.includes(category)) filter.category = category;
    if (h.PRIORITIES.includes(priority)) filter.priority = priority;
    if (h.STATUSES.includes(status)) filter.status = status;

    const now = new Date();
    const raw = await Task.find(filter).sort(sort === 'newest' ? { createdAt: -1 } : { dueDate: 1 }).lean();
    const tasks = raw.map((t) => h.decorate(t, now));
    if (sort === 'urgent') tasks.sort((a, b) => b.meta.urgency - a.meta.urgency);

    res.render('tasks', {
      title: 'Tasks',
      tasks,
      query: { q, category, priority, status, sort },
      filtered: Boolean(q || filter.category || filter.priority || filter.status),
    });
  } catch (err) {
    next(err);
  }
});

// ---- Create ----------------------------------------------------------------
router.get('/new', (req, res) => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  res.render('task-form', {
    title: 'Plant a task',
    isEdit: false,
    action: '/tasks',
    errors: [],
    task: { title: '', description: '', category: 'Study', priority: 'Medium', status: 'Pending', dueInput: h.toInputDate(tomorrow) },
  });
});

router.post('/', async (req, res, next) => {
  try {
    const { errors, data } = readForm(req.body);
    if (errors.length) {
      return res.status(400).render('task-form', {
        title: 'Plant a task', isEdit: false, action: '/tasks', errors,
        task: { ...data, status: 'Pending', dueInput: h.str(req.body.dueDate) },
      });
    }
    delete data.status; // new tasks always start as seeds
    await Task.create({ ...data, user: req.session.user.id });
    req.session.flash = { type: 'success', msg: 'Seed planted! 🌱 Water it by focusing on it.' };
    res.redirect('/tasks');
  } catch (err) {
    next(err);
  }
});

// ---- Edit / update ---------------------------------------------------------
router.get('/:id/edit', async (req, res, next) => {
  try {
    const task = await findOwn(req);
    if (!task) return res.status(404).render('error', { title: 'Not found', code: 404, message: 'That plant is not in your garden.' });
    res.render('task-form', {
      title: 'Edit task',
      isEdit: true,
      action: `/tasks/${task._id}?_method=PUT`,
      errors: [],
      task: { ...task.toObject(), dueInput: h.toInputDate(task.dueDate) },
      id: task._id,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const task = await findOwn(req);
    if (!task) return res.status(404).render('error', { title: 'Not found', code: 404, message: 'That plant is not in your garden.' });

    const { errors, data } = readForm(req.body);
    if (errors.length) {
      return res.status(400).render('task-form', {
        title: 'Edit task', isEdit: true, action: `/tasks/${task._id}?_method=PUT`, errors, id: task._id,
        task: { ...data, dueInput: h.str(req.body.dueDate) },
      });
    }
    const { status, ...fields } = data;
    task.set(fields);
    if (status) applyStatus(task, status);
    await task.save();
    req.session.flash = { type: 'success', msg: 'Task updated.' };
    res.redirect('/tasks');
  } catch (err) {
    next(err);
  }
});

// ---- Delete ----------------------------------------------------------------
router.delete('/:id', async (req, res, next) => {
  try {
    await Task.deleteOne({ _id: req.params.id, user: req.session.user.id });
    req.session.flash = { type: 'info', msg: 'Plant removed from your garden.' };
    res.redirect(h.safeBack(req.body.back, '/tasks'));
  } catch (err) {
    next(err);
  }
});

// ---- Status management -----------------------------------------------------
router.post('/:id/status', async (req, res, next) => {
  try {
    const status = h.str(req.body.status);
    const back = h.safeBack(req.body.back, '/tasks');
    if (!h.STATUSES.includes(status)) return res.redirect(back);

    const task = await findOwn(req);
    if (!task) return res.status(404).render('error', { title: 'Not found', code: 404, message: 'That plant is not in your garden.' });

    applyStatus(task, status);
    await task.save();
    const msgs = {
      Pending: 'Back to a seed. 🌰',
      'In Progress': 'It sprouted! 🌿 Keep watering it.',
      Completed: 'Bloomed! 🌸 +10 XP',
    };
    req.session.flash = { type: 'success', msg: msgs[status] };
    res.redirect(back);
  } catch (err) {
    next(err);
  }
});

// ---- Focus timer ("watering") ---------------------------------------------
router.get('/:id/focus', async (req, res, next) => {
  try {
    const task = await findOwn(req);
    if (!task) return res.status(404).render('error', { title: 'Not found', code: 404, message: 'That plant is not in your garden.' });
    res.render('focus', { title: 'Focus', task: h.decorate(task.toObject()) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/focus', async (req, res, next) => {
  try {
    const minutes = Math.floor(Number(req.body.minutes));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 180) {
      return res.status(400).json({ error: 'Minutes must be between 1 and 180.' });
    }
    const task = await findOwn(req);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    task.focusMinutes += minutes;
    if (task.status === 'Pending') applyStatus(task, 'In Progress'); // watering a seed makes it sprout
    await task.save();
    res.json({ focusMinutes: task.focusMinutes, status: task.status });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
