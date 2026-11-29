/* WGU Classes practice test v3. One engine for every course: the page's #app names its bank (data-bank) and
   storage key (data-key). Bank format (data/<code>.json): exam {items, minutes}, topics {id: name},
   competencies {name: [topic ids]}, blueprint {topic id: count}, questions [{t, q, o: [key, 3 distractors], w}].
   Optional: exam.label names the timed test (default "Mock exam"; D385 uses "Concept check", as it is assessed by a
   performance task) and exam.note replaces the "the real exam is ..." line.
   Storage (all under wgu.<key>.*, every access wrapped so the page works with storage blocked):
     missed  {questionIndex: rightStreak}  -- leaves the list after two right answers in a row
     hist    [{d, mode, right, n, mins}]    -- finished tests, newest last, max 30
     misses  {questionIndex: timesMissed}  -- every question ever missed (never shrinks), for the all-time review
     run     the in-progress test, so a reload or a closed tab resumes it
   Exam-style modes (mock, review = every question ever missed, retry = the misses of the test just finished) share
   the jump grid, flags and the instant option; only the mock is timed and counts unanswered questions as wrong.
     instant true = exam-style tests show right/wrong as each question is answered (the home-screen checkbox;
             it can also be switched mid-test). A revealed answer is locked (S.seen), so it can't be changed. */
(function () {
  var app = document.getElementById('app');
  if (!app) return;
  var KEY = 'wgu.' + (app.getAttribute('data-key') || 'test') + '.';
  var B = null, S = null, tick = null;

  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(KEY + k)); return v == null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { if (v == null) localStorage.removeItem(KEY + k); else localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* blocked */ } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pct(r, n) { return n ? Math.round(100 * r / n) : 0; }
  function compOf(t) { for (var c in B.competencies) if (B.competencies[c].indexOf(t) >= 0) return c; return ''; }
  function mockName() { return (B.exam && B.exam.label) || 'Mock exam'; }
  function exam(m) { return m === 'mock' || m === 'review' || m === 'retry'; }
  function everMissed() { // most-missed first, ties in random order
    var m = get('misses', {}), cur = get('missed', {});
    Object.keys(cur).forEach(function (k) { if (!m[k]) m[k] = 1; });
    var ids = shuffle(Object.keys(m).map(Number).filter(function (i) { return B.questions[i]; }));
    return ids.sort(function (a, b) { return m[b] - m[a]; });
  }
  var lastWrong = [];
  function idsWhere(f) { var out = []; B.questions.forEach(function (q, i) { if (f(q, i)) out.push(i); }); return out; }

  // ---- building a test ----
  function blueprintIds() {
    var picked = [], used = {};
    Object.keys(B.blueprint).forEach(function (t) {
      shuffle(idsWhere(function (q) { return q.t === t; })).slice(0, B.blueprint[t]).forEach(function (i) { picked.push(i); used[i] = 1; });
    });
    var need = B.exam.items - picked.length; // a topic short of questions is topped up from the rest
    if (need > 0) shuffle(idsWhere(function (q, i) { return !used[i]; })).slice(0, need).forEach(function (i) { picked.push(i); });
    return shuffle(picked);
  }
  function start(mode, arg) {
    var ids, title, minutes = 0;
    if (mode === 'mock') { ids = blueprintIds(); title = mockName(); minutes = B.exam.minutes; }
    else if (mode === 'comp') { ids = shuffle(idsWhere(function (q) { return B.competencies[arg].indexOf(q.t) >= 0; })).slice(0, 25); title = arg; }
    else if (mode === 'topic') { ids = shuffle(idsWhere(function (q) { return q.t === arg; })).slice(0, 20); title = B.topics[arg]; }
    else if (mode === 'review') { ids = everMissed(); title = 'All-time misses'; }
    else if (mode === 'retry') { ids = shuffle(arg || []); title = 'Retry of your misses'; }
    else if (mode === 'missed') { ids = shuffle(Object.keys(get('missed', {})).map(Number).filter(function (i) { return B.questions[i]; })); title = 'Missed questions'; }
    else { ids = shuffle(B.questions.map(function (q, i) { return i; })).slice(0, 20); title = 'Quick 20'; }
    if (!ids.length) return;
    S = { mode: mode, title: title, ids: ids, order: ids.map(function () { return shuffle([0, 1, 2, 3]); }),
          ans: ids.map(function () { return null; }), flag: {}, seen: {}, instant: exam(mode) && !!get('instant', false), at: 0, began: Date.now(), ends: minutes ? Date.now() + minutes * 60000 : 0 };
    put('run', S);
    question();
  }

  // ---- home ----
  function home() {
    clearInterval(tick); S = null; put('run', null);
    var missed = Object.keys(get('missed', {})).length, ever = everMissed().length, hist = get('hist', []);
    var mocks = hist.filter(function (h) { return h.mode === 'mock'; });
    var last2 = mocks.slice(-2), ready = last2.length === 2 && last2.every(function (h) { return pct(h.right, h.n) >= 80; });
    var comps = Object.keys(B.competencies), topics = Object.keys(B.topics);
    var h = '<div class="stack">' +
      '<p class="small">' + B.questions.length + ' questions &middot; ' + (B.exam.note ? esc(B.exam.note) : 'the real exam is ' + B.exam.items + ' items in ' + B.exam.minutes + ' minutes') + '</p>' +
      (mocks.length ? '<p>' + (ready ? '<span class="chip g">Ready: 80%+ on your last two ' + esc(mockName().toLowerCase()) + 's</span>' : '<span class="chip w">Goal: 80%+ on two ' + esc(mockName().toLowerCase()) + 's in a row</span>') + '</p>' : '') +
      '<div class="modes">' +
      '<button class="btn mode" data-go="mock"><b>' + esc(mockName()) + '</b><span>' + B.exam.items + ' questions ' + (B.exam.label ? 'weighted by competency' : 'in the exam\'s topic mix') + ', ' + B.exam.minutes + '-minute timer, scored at the end</span></button>' +
      '<button class="btn mode" data-go="quick"><b>Quick 20</b><span>20 random questions with instant feedback</span></button>' +
      '<button class="btn mode" data-go="missed"' + (missed ? '' : ' disabled') + '><b>Missed questions (' + missed + ')</b><span>Each leaves the list after two right answers in a row</span></button>' +
      '<button class="btn mode" data-go="review"' + (ever ? '' : ' disabled') + '><b>All-time misses (' + ever + ')</b><span>Every question you have ever missed, most-missed first, untimed, with the jump grid. Pairs with the show-answers option below</span></button>' +
      '</div>' +
      '<label class="check small"><input type="checkbox" id="instantChk"' + (get('instant', false) ? ' checked' : '') + '> ' +
      'Show right and wrong as I answer in the ' + esc(mockName().toLowerCase()) + ' and the all-time misses test (each answer locks once it is shown)</label>' +
      '<div class="pick-row"><label for="compSel" class="small">Competency drill (25)</label><select id="compSel">' +
      comps.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select><button class="btn" data-go="comp">Start</button></div>' +
      '<div class="pick-row"><label for="topSel" class="small">Topic drill (20)</label><select id="topSel">' +
      topics.map(function (t) { return '<option value="' + t + '">' + esc(B.topics[t]) + ' (' + idsWhere(function (q) { return q.t === t; }).length + ')</option>'; }).join('') +
      '</select><button class="btn" data-go="topic">Start</button></div>';
    if (hist.length) {
      h += '<h3>Recent results</h3><div class="tablewrap"><table><thead><tr><th>Date</th><th>Test</th><th>Score</th><th>Time</th></tr></thead><tbody>' +
        hist.slice(-8).reverse().map(function (x) {
          var p = pct(x.right, x.n);
          return '<tr><td>' + esc(x.d) + '</td><td>' + esc(x.title || x.mode) + '</td><td><span class="chip ' + (p >= 80 ? 'g' : p >= 65 ? 'w' : 'b') + '">' + p + '%</span> ' + x.right + '/' + x.n + '</td><td>' + x.mins + ' min</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<button class="btn" data-go="clear">Clear my results and missed list</button>';
    }
    app.innerHTML = h + '</div>';
  }

  // ---- one question ----
  function q() { return B.questions[S.ids[S.at]]; }
  function timerText() {
    if (!S.ends) return '';
    var s = Math.max(0, Math.round((S.ends - Date.now()) / 1000));
    return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  }
  function question() {
    clearInterval(tick);
    var mock = exam(S.mode), Q = q(), ord = S.order[S.at], a = S.ans[S.at], shown = a != null && (!mock || S.instant || !!S.seen[S.at]);
    if (mock && shown && !S.seen[S.at]) { S.seen[S.at] = 1; put('run', S); }
    var done = S.ans.filter(function (x) { return x != null; }).length;
    var h = '<div class="stack">' +
      '<div class="qbar"><span>' + esc(S.title) + ' &middot; question ' + (S.at + 1) + ' of ' + S.ids.length + ' &middot; ' + esc(B.topics[Q.t]) + '</span>' +
      (mock ? '<span class="qtools"><button class="btn small-btn" data-go="instant" aria-pressed="' + !!S.instant + '">' +
        (S.instant ? 'Answers: shown' : 'Answers: at the end') + '</button>' + (S.ends ? '<span class="timer" id="timer">' + timerText() + '</span>' : '') + '</span>' : '') + '</div>' +
      '<div class="progress" aria-hidden="true"><span style="width:' + pct(done, S.ids.length) + '%"></span></div>' +
      '<p class="qtext">' + esc(Q.q) + '</p><div class="opts">' +
      ord.map(function (o, k) {
        var cls = 'btn opt';
        if (mock && !shown && a === o) cls += ' pick';
        if (shown) { if (o === 0) cls += ' ok'; else if (a === o) cls += ' bad'; }
        return '<button class="' + cls + '" data-opt="' + o + '"' + (shown ? ' disabled' : '') + '>' + (k + 1) + '. ' + esc(Q.o[o]) + '</button>';
      }).join('') + '</div>';
    if (shown) h += '<div class="why">' + (a === 0 ? '<b class="ans-ok">Right.</b> ' : '<b class="ans-bad">Not quite.</b> The answer is <b>' + esc(Q.o[0]) + '</b>. ') + esc(Q.w || '') + '</div>';
    h += '<div class="navrow">';
    if (mock) {
      h += '<button class="btn" data-go="prev"' + (S.at ? '' : ' disabled') + '>Previous</button>' +
        '<button class="btn" data-go="flag">' + (S.flag[S.at] ? 'Unflag' : 'Flag') + '</button>' +
        (S.at < S.ids.length - 1 ? '<button class="btn primary" data-go="next">Next</button>' : '<button class="btn primary" data-go="submit">Submit</button>');
    } else {
      h += '<button class="btn" data-go="quit">End and score</button>' +
        (shown ? (S.at < S.ids.length - 1 ? '<button class="btn primary" data-go="next">Next</button>' : '<button class="btn primary" data-go="submit">See results</button>') : '');
    }
    h += '</div>';
    if (mock) {
      h += '<div class="qgrid" aria-label="Jump to a question">' + S.ids.map(function (x, i) {
        var st = S.ans[i] == null ? '' : S.seen[i] ? (S.ans[i] === 0 ? ' ok' : ' bad') : ' done';
        return '<button class="btn' + st + (S.flag[i] ? ' flag' : '') + (i === S.at ? ' cur' : '') + '" data-jump="' + i + '" aria-label="Question ' + (i + 1) + (st === ' ok' ? ', right' : st === ' bad' ? ', wrong' : '') + '">' + (i + 1) + '</button>';
      }).join('') + '</div><button class="btn" data-go="submit">' + (S.ends ? 'Submit now' : 'End and score') + '</button>';
      if (S.ends) tick = setInterval(function () {
        var t = document.getElementById('timer');
        if (!t) return;
        t.textContent = timerText();
        if (S.ends - Date.now() < 5 * 60000) t.className = 'timer low';
        if (Date.now() >= S.ends) finish();
      }, 1000);
    }
    app.innerHTML = h + '</div>';
  }
  function choose(o) {
    if (S.ans[S.at] != null && (!exam(S.mode) || S.seen[S.at])) return;
    S.ans[S.at] = o; put('run', S);
    question();
  }

  // ---- scoring ----
  function finish() {
    clearInterval(tick);
    var missed = get('missed', {}), misses = get('misses', {}), n = 0, right = 0, byT = {}, byC = {}, wrong = [];
    S.ids.forEach(function (id, i) {
      var a = S.ans[i];
      if (S.mode !== 'mock' && a == null) return; // a drill ended early scores only what was answered
      var Q = B.questions[id], ok = a === 0, c = compOf(Q.t);
      n++; if (ok) right++;
      byT[Q.t] = byT[Q.t] || [0, 0]; byT[Q.t][1]++; if (ok) byT[Q.t][0]++;
      byC[c] = byC[c] || [0, 0]; byC[c][1]++; if (ok) byC[c][0]++;
      if (ok) { if (id in missed) { missed[id]++; if (missed[id] >= 2) delete missed[id]; } }
      else { missed[id] = 0; misses[id] = (misses[id] || 0) + 1; wrong.push([id, a]); }
    });
    put('missed', missed); put('misses', misses); put('run', null);
    lastWrong = wrong.map(function (w) { return w[0]; });
    var mins = Math.max(1, Math.round((Date.now() - S.began) / 60000));
    if (n) {
      var hist = get('hist', []);
      var shownN = Object.keys(S.seen || {}).length;
      hist.push({ d: new Date().toISOString().slice(0, 10), mode: S.mode, title: S.title + (shownN ? ' (answers shown)' : ''), right: right, n: n, mins: mins });
      put('hist', hist.slice(-30));
    }
    var p = pct(right, n);
    var h = '<div class="stack"><p class="eyebrow">' + esc(S.title) + ' &middot; ' + mins + ' min</p>' +
      '<p><span class="score">' + p + '%</span> <span class="small">' + right + ' of ' + n + ' right</span></p>' +
      '<p><span class="chip ' + (p >= 80 ? 'g">At goal (80%+)' : p >= 65 ? 'w">Close: aim for 80%' : 'b">Below goal: drill the weak areas') + '</span></p>';
    if (n) {
      h += '<div class="tablewrap"><table><thead><tr><th>Competency / topic</th><th>Right</th><th>Score</th></tr></thead><tbody>';
      Object.keys(B.competencies).forEach(function (c) {
        if (!byC[c]) return;
        h += '<tr><th>' + esc(c) + '</th><td>' + byC[c][0] + '/' + byC[c][1] + '</td><td>' + pct(byC[c][0], byC[c][1]) + '%</td></tr>';
        B.competencies[c].forEach(function (t) {
          if (byT[t]) h += '<tr><td>&nbsp;&nbsp;' + esc(B.topics[t]) + '</td><td>' + byT[t][0] + '/' + byT[t][1] + '</td><td>' + pct(byT[t][0], byT[t][1]) + '%</td></tr>';
        });
      });
      h += '</tbody></table></div>';
    }
    if (wrong.length) {
      h += '<h3>Review what you missed (' + wrong.length + ')</h3><div class="review">' + wrong.map(function (w) {
        var Q = B.questions[w[0]];
        return '<div class="review-item"><b>' + esc(Q.q) + '</b>' +
          (w[1] != null ? '<span class="ans-bad">Your answer: ' + esc(Q.o[w[1]]) + '</span>' : '<span class="ans-bad">Not answered</span>') +
          '<span class="ans-ok">Answer: ' + esc(Q.o[0]) + '</span>' + (Q.w ? '<span class="small">' + esc(Q.w) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    app.innerHTML = h + '<div class="navrow">' + (wrong.length ? '<button class="btn primary" data-go="retry">Retry the ' + wrong.length + ' you missed</button>' : '') +
      '<button class="btn' + (wrong.length ? '' : ' primary') + '" data-go="home">Back to the test menu</button></div></div>';
    S = null;
    app.scrollIntoView({ block: 'start' });
  }

  // ---- events ----
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-opt')) return choose(+b.getAttribute('data-opt'));
    if (b.hasAttribute('data-jump')) { S.at = +b.getAttribute('data-jump'); put('run', S); return question(); }
    var go = b.getAttribute('data-go');
    if (go === 'mock' || go === 'quick' || go === 'missed' || go === 'review') start(go);
    else if (go === 'retry') start('retry', lastWrong);
    else if (go === 'comp') start('comp', document.getElementById('compSel').value);
    else if (go === 'topic') start('topic', document.getElementById('topSel').value);
    else if (go === 'next') { S.at++; put('run', S); question(); }
    else if (go === 'prev') { S.at--; put('run', S); question(); }
    else if (go === 'instant') { S.instant = !S.instant; put('instant', S.instant); put('run', S); question(); }
    else if (go === 'flag') { S.flag[S.at] = !S.flag[S.at]; put('run', S); question(); }
    else if (go === 'submit' || go === 'quit') {
      var left = S.ans.filter(function (x) { return x == null; }).length;
      if (S.mode === 'mock' && left && !confirm(left + ' question' + (left > 1 ? 's are' : ' is') + ' unanswered and will count as wrong. Submit anyway?')) return;
      finish();
    }
    else if (go === 'home') home();
    else if (go === 'clear') { if (confirm('Clear your results and missed list for this course?')) { put('hist', null); put('missed', null); put('misses', null); home(); } }
  });
  app.addEventListener('change', function (e) {
    if (e.target.id === 'instantChk') put('instant', e.target.checked);
  });
  document.addEventListener('keydown', function (e) {
    if (!S || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key >= '1' && e.key <= '4') {
      var btn = app.querySelectorAll('.opt')[+e.key - 1];
      if (btn && !btn.disabled) btn.click();
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      var nx = app.querySelector('[data-go="next"]');
      if (nx) { e.preventDefault(); nx.click(); }
    } else if (e.key === 'ArrowLeft') {
      var pv = app.querySelector('[data-go="prev"]');
      if (pv && !pv.disabled) pv.click();
    }
  });

  fetch(app.getAttribute('data-bank') + '?v=dev').then(function (r) { return r.json(); }).then(function (d) {
    B = d;
    var run = get('run', null);
    if (run && run.ids && run.ids.every(function (i) { return B.questions[i]; })) {
      S = run; S.seen = S.seen || {}; // resume after a reload; a mock whose time ran out while the tab was closed is scored as it stands
      if (S.ends && S.ends <= Date.now()) finish(); else question();
    } else home();
  }).catch(function () {
    app.innerHTML = '<p class="small">The questions could not be loaded. Reload the page to try again.</p>';
  });
})();
