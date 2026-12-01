/* Shared Cover Window current-games helpers for richdiskin.com home and /thecoverwindow/.
   Fetched copy is applied with textContent only. Never writes innerHTML. */
(function (root) {
  var STORIES = "https://stories.thecoverwindow.com";
  var FEED = "https://raw.githubusercontent.com/richdiskin/cover-window-data/main/";
  var MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function typographWeek(s) {
    s = String(s || "");
    // Keep "Dec 5, 2026" on one line.
    s = s.replace(/\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?) (\d{1,2}), (\d{4})\b/g, "$1\u00a0$2,\u00a0$3");
    // Keep "Saturday Dec 5" / "Sat Dec 5" together so the weekday does not wrap alone.
    s = s.replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) ((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?)\u00a0/g, "$1\u00a0$2\u00a0");
    return s;
  }

  // Live H1 style for a college week index, typographed. day is YYYY-MM-DD (the Saturday).
  function collegeWeekHeading(day) {
    if (!day) return "";
    var d = new Date(day + "T12:00:00Z");
    if (isNaN(d.getTime())) return "";
    var mon = MONTHS[d.getUTCMonth()].replace(/^./, function (c) { return c.toUpperCase(); });
    return typographWeek("College football, " + WEEKDAYS[d.getUTCDay()] + " " + mon + " " + d.getUTCDate() + ", " + d.getUTCFullYear() + ": games");
  }

  function clean(t) { return String(t || "").trim().replace(/^No\.\s*\d+\s+/i, ""); }
  function slugify(s) {
    return String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function fold(s) {
    return String(s || "").normalize ? String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "") : String(s || "");
  }
  function slugs(name) {
    var a = slugify(clean(name)), b = slugify(clean(fold(name)));
    return a === b ? [a] : [a, b];
  }
  function gameSlugs(g) {
    var out = [];
    slugs(g.away && g.away.team).forEach(function (a) {
      slugs(g.home && g.home.team).forEach(function (h) { out.push(a + "-at-" + h); });
    });
    return out;
  }
  function byKickoff(a, b) { return String(a.kickoff_utc || "").localeCompare(String(b.kickoff_utc || "")); }
  function games(data) {
    return (data && Array.isArray(data.games))
      ? data.games.filter(function (g) { return g && g.matchup && g.away && g.home; }).sort(byKickoff)
      : [];
  }
  function saturday(data) {
    var dts = (data && data.slate_dates) || [];
    return dts.find(function (d) { return new Date(d + "T12:00:00Z").getUTCDay() === 6; }) || dts[dts.length - 1] || null;
  }
  function collegeFolder(day) {
    if (!day) return null;
    return STORIES + "/college/" + day.slice(0, 4) + "/" + MONTHS[parseInt(day.slice(5, 7), 10) - 1] + "-" + day.slice(8, 10);
  }

  function setLink(a, href, text) {
    if (!a) return;
    if (href) a.setAttribute("href", href);
    var span = a.querySelector("span") || a;
    span.textContent = typographWeek(text);
  }

  function featuredFrom(list, folder, has) {
    var withFan = [];
    list.forEach(function (g) {
      var href = null;
      gameSlugs(g).forEach(function (slug) {
        var u = folder + "/" + slug + "/fanatic/";
        if (!href && has(u)) href = u;
      });
      if (!href) return;
      var label = (g.display && g.display.fanatic_headline) || (g.matchup ? g.matchup + ", Fanatic" : "");
      withFan.push({ href: href, text: label, kickoff_utc: g.kickoff_utc || "" });
    });
    // Last 3 by kickoff (the later games on the week), then show those in kickoff order.
    withFan.sort(byKickoff);
    return withFan.slice(Math.max(0, withFan.length - 3)).sort(byKickoff);
  }

  function weekHrefFolder(a) {
    var href = (a && a.getAttribute("href")) || "";
    var m = href.match(/^(https:\/\/stories\.thecoverwindow\.com\/college\/\d{4}\/[a-z]{3}-\d{2})\/?$/);
    return m ? m[1] : "";
  }

  function updateCollegeNowLinks(list, day, folder, has) {
    var heading = collegeWeekHeading(day);
    var title = document.getElementById("cfb-title");
    if (title && heading) title.textContent = heading;
    var weekA = document.getElementById("cw-college-week");
    if (weekA && folder && heading) {
      var already = weekHrefFolder(weekA) === folder;
      setLink(weekA, folder + "/", heading);
      // If the nav is already on this week, keep the curated featured links.
      if (already) return;
    }
    if (!folder || !has) return;
    var feats = featuredFrom(list || [], folder, has);
    var i, a;
    for (i = 0; i < 3; i++) {
      a = document.getElementById("cw-featured-" + i);
      if (!a) continue;
      if (!feats[i]) { a.hidden = true; continue; }
      a.hidden = false;
      setLink(a, feats[i].href, feats[i].text);
    }
  }

  function nflWeekBuilt(data, has) {
    var week = parseInt((data && data.week) || 0, 10), season = (data && data.season) || 2026;
    if (!week || !has) return null;
    var wk = STORIES + "/nfl/" + season + "/week-" + week + "/";
    var built = false;
    // has() may only test exact URLs; scan via a list if provided later. For Set-backed has, callers pass a function that can search.
    if (typeof has.prefix === "function") built = has.prefix(wk, /\/fanatic\/$/);
    return built ? wk : null;
  }

  function updateNflNowLinks(data, has) {
    var wk = nflWeekBuilt(data, has);
    if (!wk) return;
    var a = document.getElementById("cw-nfl-week");
    var week = parseInt(data.week, 10);
    if (a && week) setLink(a, wk, "NFL Week " + week);
  }

  function locsFromXml(t) {
    var out = [], re = /<loc>\s*([^<\s]+)\s*<\/loc>/g, m;
    while ((m = re.exec(t))) out.push(m[1]);
    return out;
  }
  function isSitemap(u) { return /sitemap[^/]*\.xml$/i.test(u); }
  function loadSitemap(url) {
    return fetch(url, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (t) {
        var locs = locsFromXml(t), leaves = [], kids = [];
        locs.forEach(function (u) { (isSitemap(u) ? kids : leaves).push(u); });
        if (!kids.length) return leaves;
        return Promise.all(kids.map(loadSitemap)).then(function (parts) {
          parts.forEach(function (p) { leaves = leaves.concat(p); });
          return leaves;
        });
      });
  }
  function getJson(path) {
    return fetch(FEED + path, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  function hasFromList(list) {
    var set = new Set(list || []);
    var fn = function (u) { return set.has(u); };
    fn.prefix = function (prefix, endRe) {
      var found = false;
      set.forEach(function (u) {
        if (u.indexOf(prefix) === 0 && (!endRe || endRe.test(u))) found = true;
      });
      return found;
    };
    return fn;
  }

  // Home (and any page with the current-games now-links) boot: follow games.json when the week is on Games.
  function boot() {
    var sitemap = loadSitemap(STORIES + "/sitemap.xml").catch(function () { return null; });
    Promise.all([getJson("games.json"), getJson("nfl/games.json"), sitemap])
      .then(function (res) {
        var cfb = res[0], nfl = res[1], locs = res[2];
        if (!locs || !locs.length) return;
        var has = hasFromList(locs);
        var list = games(cfb), day = saturday(cfb), folder = collegeFolder(day);
        if (list.length && day && folder && has(folder + "/")) {
          updateCollegeNowLinks(list, day, folder, has);
        }
        updateNflNowLinks(nfl, has);
      })
      .catch(function () { /* keep static now-links */ });
  }

  root.CWCurrent = {
    STORIES: STORIES,
    typographWeek: typographWeek,
    collegeWeekHeading: collegeWeekHeading,
    games: games,
    saturday: saturday,
    collegeFolder: collegeFolder,
    updateCollegeNowLinks: updateCollegeNowLinks,
    updateNflNowLinks: updateNflNowLinks,
    hasFromList: hasFromList,
    boot: boot
  };
})(window);
