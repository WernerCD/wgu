/* WGU Classes course list v2: renders data/courses.json on the home page.
   #degree  progress summary (earned / total competency units)
   #current one card per course in progress
   #planned and #passed  one compact table per term, newest term first for passed courses */
(function () {
  var cur = document.getElementById('current');
  if (!cur) return;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function cu(n) { return n + ' CU'; }

  function card(c) {
    var h = '<article class="card" id="' + esc(c.code.toLowerCase()) + '">' +
      '<div class="course-head"><span class="course-code">' + esc(c.code) + '</span><span class="chip i">In progress</span></div>' +
      '<h3>' + esc(c.name) + '</h3>' +
      '<p class="small">' + cu(c.cu) + ' &middot; ' + esc(c.kind) + ' assessment' + (c.date ? ' &middot; ' + esc(c.date) : '') + '</p>';
    if (c.progress) h += '<p class="small">' + esc(c.progress) + '</p>';
    if (c.assessment) h += '<p class="small"><b>Assessment:</b> ' + esc(c.assessment) + '</p>';
    if (c.competencies && c.competencies.length) h += '<ul class="small">' + c.competencies.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (c.practice) h += '<a class="btn primary" href="' + esc(c.practice) + '">Practice test</a>';
    return h + '</article>';
  }

  function byTerm(list) {
    var terms = [], map = {};
    list.forEach(function (c) { if (!map[c.term]) { map[c.term] = []; terms.push(c.term); } map[c.term].push(c); });
    return terms.map(function (t) { return { term: t, courses: map[t] }; });
  }

  function table(group, showDate) {
    var total = group.courses.reduce(function (s, c) { return s + c.cu; }, 0);
    return '<div class="stack"><h3>' + esc(group.term) + ' <span class="small">&middot; ' + cu(total) + '</span></h3>' +
      '<div class="tablewrap"><table class="courses"><thead><tr><th>Course</th><th>Name</th><th>CU</th><th>Assessment</th>' +
      (showDate ? '<th>Passed</th>' : '') + '</tr></thead><tbody>' +
      group.courses.map(function (c) {
        return '<tr id="' + esc(c.code.toLowerCase()) + '"><td class="course-code">' + esc(c.code) + '</td><td>' + esc(c.name) +
          (c.progress ? '<div class="small">' + esc(c.progress) + '</div>' : '') +
          (c.practice ? ' <a href="' + esc(c.practice) + '">Practice test</a>' : '') + '</td><td>' + c.cu + '</td><td>' + esc(c.kind) + '</td>' +
          (showDate ? '<td>' + esc(c.date || '') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  fetch('data/courses.json?v=dev').then(function (r) { return r.json(); }).then(function (d) {
    var all = d.courses;
    var now = all.filter(function (c) { return c.status === 'current'; });
    var planned = all.filter(function (c) { return c.status === 'planned'; });
    var passed = all.filter(function (c) { return c.status === 'done'; });
    var g = d.degree;
    if (g && $('degree')) {
      var inTerm = now.reduce(function (s, c) { return s + c.cu; }, 0);
      var left = g.total_cu - g.earned_cu;
      var p = Math.round(100 * g.earned_cu / g.total_cu);
      $('degree').innerHTML = '<p><b>' + esc(g.name) + '</b></p>' +
        '<div class="progress" role="img" aria-label="' + g.earned_cu + ' of ' + g.total_cu + ' competency units earned"><span style="width:' + p + '%"></span></div>' +
        '<p class="small">' + g.earned_cu + ' of ' + g.total_cu + ' CU earned (' + p + '%, including ' + g.transfer_cu + ' transfer CU) &middot; ' +
        left + ' CU to go, ' + inTerm + ' of them in progress now &middot; from the degree plan, ' + esc(d.updated) + '</p>';
    }
    cur.innerHTML = now.length ? now.map(card).join('') : '<p class="small">No course in progress.</p>';
    if ($('planned')) $('planned').innerHTML = byTerm(planned).map(function (gr) { return table(gr, false); }).join('');
    if ($('passed')) $('passed').innerHTML = byTerm(passed).sort(function (a, b) { return b.term.localeCompare(a.term); })
      .map(function (gr) { return table(gr, true); }).join('');
  }).catch(function () {
    cur.innerHTML = '<p class="small">The course list could not be loaded. Reload the page to try again.</p>';
  });
})();
