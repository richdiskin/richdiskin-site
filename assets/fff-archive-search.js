/* Faith Family Freedom archive: instant full-text search with Pagefind (self-hosted).
   The static 238-story list and the built-in headline/summary filter stay in the page,
   so the archive works with JavaScript off and falls back to that filter if Pagefind cannot load. */
(function () {
  "use strict";
  var q = document.getElementById("fff-archive-q");
  var cat = document.getElementById("fff-archive-cat");
  var list = document.getElementById("fff-archive-list");
  var count = document.getElementById("fff-archive-count");
  if (!q || !cat || !list) return;

  var results = document.createElement("ul");
  results.className = "fff-search-results";
  results.id = "fff-search-results";
  results.hidden = true;
  results.setAttribute("aria-label", "Search results");
  list.parentNode.insertBefore(results, list);

  var pagefind = null;
  var loading = null;
  function loadPagefind() {
    if (loading) return loading;
    loading = import("/assets/vendor/pagefind/pagefind.js").then(function (pf) {
      pagefind = pf;
      return pf;
    }).catch(function () { pagefind = null; return null; });
    return loading;
  }
  q.addEventListener("focus", loadPagefind, { once: true });

  // The index lives in /assets/vendor/pagefind, so Pagefind prefixes result URLs with /assets/vendor.
  function storyUrl(u) {
    u = String(u || "");
    return u.indexOf("/assets/vendor/faithfamilyfreedom/") === 0 ? u.slice("/assets/vendor".length) : u;
  }
  function showStatic() {
    results.hidden = true;
    results.innerHTML = "";
    list.hidden = false;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function safeExcerpt(html) {
    // Pagefind marks matches with <mark>; allow only that tag through.
    return esc(html).replace(/&lt;mark&gt;/g, "<mark>").replace(/&lt;\/mark&gt;/g, "</mark>");
  }

  var token = 0;
  var timer = null;
  function run() {
    var needle = (q.value || "").trim();
    if (needle.length < 2) { showStatic(); return; }
    var mine = ++token;
    loadPagefind().then(function (pf) {
      if (!pf || mine !== token) return;
      var opts = {};
      opts.filters = cat.value ? { section: "story", category: cat.value } : { section: "story" };
      return pf.search(needle, opts).then(function (search) {
        if (mine !== token) return;
        var top = search.results.slice(0, 40);
        return Promise.all(top.map(function (r) { return r.data(); })).then(function (items) {
          if (mine !== token) return;
          render(items, search.results.length, needle);
        });
      });
    });
  }
  var baseCount = count ? count.textContent : "";
  function restoreCount() {
    // Let the built-in filter recompute its own count.
    q.dispatchEvent(new Event("input", { bubbles: false }));
  }
  function render(items, total, needle) {
    if (!items.length) {
      results.innerHTML = "";
      results.hidden = true;
      list.hidden = false;
      if (count) count.textContent = "No stories match \u201c" + needle + "\u201d";
      Array.prototype.forEach.call(list.querySelectorAll("li"), function (li) { li.hidden = true; });
      return;
    }
    var html = items.map(function (d) {
      var m = d.meta || {};
      var meta = "";
      if (m.category || m.date) meta = '<p class="fff-archive-meta">' + (m.category ? "<span>" + esc(m.category) + "</span>" : "") + (m.date ? "<span>" + esc(m.date) + "</span>" : "") + "</p>";
      return '<li><a class="fff-archive-card" href="' + esc(storyUrl(d.url)) + '">' + meta + "<h2>" + esc(m.title || "") + "</h2><p>" + safeExcerpt(d.excerpt || "") + "</p></a></li>";
    }).join("");
    results.innerHTML = html;
    results.hidden = false;
    list.hidden = true;
    if (count) count.textContent = total + (total === 1 ? " story" : " stories") + " found";
  }

  // Capture phase so we decide before the built-in filter runs on the same event.
  q.addEventListener("input", function () {
    clearTimeout(timer);
    var needle = (q.value || "").trim();
    if (needle.length < 2) { token++; showStatic(); return; }
    timer = setTimeout(run, 120);
  });
  cat.addEventListener("change", function () {
    if ((q.value || "").trim().length >= 2) { clearTimeout(timer); timer = setTimeout(run, 0); }
  });
  window.addEventListener("DOMContentLoaded", function () {
    if ((q.value || "").trim().length >= 2) run();
  });
  if (document.readyState !== "loading" && (q.value || "").trim().length >= 2) run();
})();
