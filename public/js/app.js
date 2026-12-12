// Small progressive enhancements. The app works without JavaScript except the focus timer.
(function () {
  // Confirm before destructive actions: <form data-confirm="...">
  document.addEventListener('submit', function (e) {
    var msg = e.target.getAttribute && e.target.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) e.preventDefault();
  });

  // Fade out flash messages.
  var flash = document.querySelector('.flash');
  if (flash) {
    setTimeout(function () { flash.classList.add('hide'); }, 4500);
    setTimeout(function () { flash.remove(); }, 5000);
  }

  // ---- Focus timer ("watering" a plant) ----------------------------------
  var root = document.getElementById('focus');
  if (!root) return;

  var clock = document.getElementById('clock');
  var startBtn = document.getElementById('start');
  var resetBtn = document.getElementById('reset');
  var logBtn = document.getElementById('log');
  var msg = document.getElementById('msg');
  var modes = root.querySelectorAll('.mode');

  var total = 25 * 60;      // chosen session length in seconds
  var remaining = total;    // seconds left
  var endAt = 0;            // timestamp when the timer should hit zero
  var tick = null;

  function fmt(s) {
    var m = Math.floor(s / 60), r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }
  function paint() {
    clock.textContent = fmt(remaining);
    document.title = (tick ? fmt(remaining) + ' · ' : '') + 'Focus · Bloom';
  }
  function setRunning(on) {
    root.classList.toggle('running', on);
    startBtn.textContent = on ? 'Pause' : (remaining < total ? 'Resume' : 'Start');
    logBtn.disabled = !(on || remaining < total);
    modes.forEach(function (m) { m.disabled = on; });
  }
  function stop() { clearInterval(tick); tick = null; }

  function start() {
    endAt = Date.now() + remaining * 1000;
    tick = setInterval(function () {
      remaining = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      paint();
      if (remaining === 0) { stop(); setRunning(false); log(true); }
    }, 250);
    setRunning(true);
  }

  function log(auto) {
    var minutes = Math.floor((total - remaining) / 60);
    if (auto) minutes = Math.round(total / 60);
    if (minutes < 1) {
      msg.textContent = 'Focus for at least a minute to water your plant.';
      return;
    }
    fetch(root.dataset.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': root.dataset.csrf },
      body: JSON.stringify({ minutes: minutes }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'Could not save');
        msg.textContent = '💧 Watered! +' + minutes + ' min logged (' + res.d.focusMinutes + ' min total). Refreshing your plant…';
        stop(); remaining = total; paint(); setRunning(false);
        setTimeout(function () { location.reload(); }, 1600);
      })
      .catch(function (err) { msg.textContent = 'Could not save your session: ' + err.message; });
  }

  startBtn.addEventListener('click', function () {
    if (tick) { stop(); setRunning(false); } else { start(); }
  });
  resetBtn.addEventListener('click', function () {
    stop(); remaining = total; paint(); setRunning(false);
  });
  logBtn.addEventListener('click', function () {
    stop(); setRunning(false); log(false);
  });
  modes.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (tick) return;
      modes.forEach(function (m) { m.classList.remove('on'); });
      btn.classList.add('on');
      total = remaining = Number(btn.dataset.min) * 60;
      paint(); setRunning(false);
    });
  });
  paint();
})();
