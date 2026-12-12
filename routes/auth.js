const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const { redirectIfAuthed } = require('../middleware/auth');
const { str } = require('../utils/helpers');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Regenerating the session on login prevents session-fixation attacks.
function startSession(req, res, next, user, msg) {
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.user = { id: String(user._id), name: user.name, email: user.email };
    req.session.csrf = crypto.randomBytes(24).toString('hex');
    req.session.flash = { type: 'success', msg };
    req.session.save(() => res.redirect('/dashboard'));
  });
}

router.get('/register', redirectIfAuthed, (req, res) => {
  res.render('register', { title: 'Join', errors: [], form: {} });
});

router.post('/register', redirectIfAuthed, async (req, res, next) => {
  try {
    const name = str(req.body.name);
    const email = str(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const confirm = typeof req.body.confirm === 'string' ? req.body.confirm : '';

    const errors = [];
    if (name.length < 2 || name.length > 60) errors.push('Name must be 2 to 60 characters.');
    if (!EMAIL_RE.test(email)) errors.push('Please enter a valid email address.');
    if (password.length < 6) errors.push('Password must be at least 6 characters.');
    if (password !== confirm) errors.push('Passwords do not match.');
    if (!errors.length && (await User.exists({ email }))) errors.push('That email is already registered.');

    if (errors.length) {
      return res.status(400).render('register', { title: 'Join', errors, form: { name, email } });
    }

    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
    startSession(req, res, next, user, `Welcome, ${name.split(' ')[0]}! Plant your first task. 🌱`);
  } catch (err) {
    next(err);
  }
});

router.get('/login', redirectIfAuthed, (req, res) => {
  res.render('login', { title: 'Log in', errors: [], form: {} });
});

router.post('/login', redirectIfAuthed, async (req, res, next) => {
  try {
    const email = str(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = email ? await User.findOne({ email }) : null;
    const ok = user && (await bcrypt.compare(password, user.passwordHash));

    if (!ok) {
      // Same message for unknown email and wrong password, so accounts can't be probed.
      return res.status(401).render('login', { title: 'Log in', errors: ['Incorrect email or password.'], form: { email } });
    }
    startSession(req, res, next, user, `Welcome back, ${user.name.split(' ')[0]}!`);
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.redirect('/login');
  });
});

module.exports = router;
