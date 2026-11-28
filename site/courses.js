/* WGU Classes course cards v1: renders data/courses.json into #current and #past on the home page. */
(function () {
  var cur = document.getElementById('current'), past = document.getElementById('past');
  if (!cur || !past) return;
  var LABEL = { current: ['In progress', 'i'], done: ['Passed', 'g'], planned: ['Planned', 'w'], unknown: ['Status not recorded', 'w'] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function card(c) {
    var l = LABEL[c.status] || LABEL.unknown;
    var h = '<article class="card" id="' + esc(c.code.toLowerCase()) + '">' +
      '<div class="course-head"><span class="course-code">' + esc(c.code) + '</span><span class="chip ' + l[1] + '">' + l[0] + '</span></div>' +
      '<h3>' + esc(c.name) + '</h3>';
    if (c.progress) h += '<p class="small">' + esc(c.progress) + '</p>';
    if (c.assessment) h += '<p class="small"><b>Assessment:</b> ' + esc(c.assessment) + '</p>';
    if (c.competencies && c.competencies.length) {
      h += '<ul class="small">' + c.competencies.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    }
    if (c.practice) h += '<a class="btn primary" href="' + esc(c.practice) + '">Practice test</a>';
    return h + '</article>';
  }
  fetch('data/courses.json?v=dev').then(function (r) { return r.json(); }).then(function (d) {
    var now = d.courses.filter(function (c) { return c.status === 'current'; });
    var rest = d.courses.filter(function (c) { return c.status !== 'current'; });
    cur.innerHTML = now.length ? now.map(card).join('') : '<p class="small">No course in progress.</p>';
    past.innerHTML = rest.map(card).join('');
  }).catch(function () {
    cur.innerHTML = '<p class="small">The course list could not be loaded. Reload the page to try again.</p>';
  });
})();
