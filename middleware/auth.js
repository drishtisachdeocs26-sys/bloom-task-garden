function requireAuth(req, res, next) {
  if (req.session.user) return next();
  req.session.flash = { type: 'info', msg: 'Please log in to tend your garden.' };
  res.redirect('/login');
}

function redirectIfAuthed(req, res, next) {
  if (req.session.user) return res.redirect('/dashboard');
  next();
}

module.exports = { requireAuth, redirectIfAuthed };
