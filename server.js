require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const methodOverride = require('method-override');
const h = require('./utils/helpers');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bloom';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
// Lets HTML forms send PUT / DELETE using  action="/tasks/ID?_method=PUT"
app.use(methodOverride((req) => (req.query && req.query._method) || undefined));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: MONGO_URI }),
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 },
  })
);

// Per-request locals, flash messages and CSRF protection.
app.use((req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');

  res.locals.currentUser = req.session.user || null;
  res.locals.csrf = req.session.csrf;
  res.locals.flash = req.session.flash || null;
  res.locals.h = h;
  res.locals.path = req.path;
  delete req.session.flash;

  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const sent = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
    const a = Buffer.from(String(sent));
    const b = Buffer.from(req.session.csrf);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).render('error', { title: 'Forbidden', code: 403, message: 'Your form expired. Please go back and try again.' });
    }
  }

  next();
});

app.get('/', (req, res) => res.redirect(req.session.user ? '/dashboard' : '/login'));
app.use('/', require('./routes/auth'));
app.use('/', require('./routes/dashboard'));
app.use('/tasks', require('./routes/tasks'));

app.use((req, res) => res.status(404).render('error', { title: 'Not found', code: 404, message: 'This path leads nowhere in the garden.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { title: 'Error', code: 500, message: 'Something went wrong on our side.' });
});

mongoose
  .connect(MONGO_URI)
  .then(() => app.listen(PORT, () => console.log(`🌱 Bloom is growing at http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
