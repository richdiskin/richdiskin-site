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

  // Calendar day in America/New_York (YYYY-MM-DD). Falls back to UTC only if Intl is unavailable.
  function etDay(when) {
    var t = when instanceof Date ? when.getTime() : Date.parse(when);
    if (isNaN(t)) return "";
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
    } catch (e) {
      return new Date(t).toISOString().slice(0, 10);
    }
  }
  function isDay(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")); }
  function isSaturdayDay(d) { return isDay(d) && new Date(d + "T12:00:00Z").getUTCDay() === 6; }

  // Every slate day the feed knows about: slate_dates plus each game's own ET kickoff day.
  function slateDays(data, list) {
    var out = [];
    ((data && data.slate_dates) || []).forEach(function (d) { if (isDay(d) && out.indexOf(d) < 0) out.push(d); });
    (list || []).forEach(function (g) {
      var d = etDay(g.kickoff_utc);
      if (isDay(d) && out.indexOf(d) < 0) out.push(d);
    });
    return out.sort();
  }
  function published(folder, has) {
    if (!folder) return false;
    if (!has) return true;
    return !!has(folder + "/");
  }

  // Soonest live slate: the earliest slate day on or after today (ET) whose own slate page is published.
  // Bowl weeks publish one page per day (Dec 30, Dec 31, Jan 1, Jan 2), so this returns today instead of
  // the week's Saturday. Regular weeks publish only the Saturday page, so midweek days are skipped and
  // the Saturday is returned, exactly as before. If every slate day is past, use the latest published one.
  function currentSlateDay(data, list, has, today) {
    today = today || etDay(new Date());
    var days = slateDays(data, list), i;
    if (!days.length) return saturday(data);
    for (i = 0; i < days.length; i++) {
      if (days[i] >= today && published(collegeFolder(days[i]), has)) return days[i];
    }
    for (i = days.length - 1; i >= 0; i--) {
      if (published(collegeFolder(days[i]), has)) return days[i];
    }
    return null;
  }
  // Next published slate day after day (used for the second bowl day shown beside today's).
  function nextSlateDay(data, list, has, day) {
    var days = slateDays(data, list);
    for (var i = 0; i < days.length; i++) {
      if (days[i] > day && published(collegeFolder(days[i]), has)) return days[i];
    }
    return null;
  }
  function collegeFolder(day) {
    if (!day) return null;
    return STORIES + "/college/" + day.slice(0, 4) + "/" + MONTHS[parseInt(day.slice(5, 7), 10) - 1] + "-" + day.slice(8, 10);
  }


  // Reader-facing labels use full school names. Feed matchups use short forms such as "BYU" or "LSU".
  // UCF, UCLA and Ole Miss stay as written.
  var SCHOOL_NAMES = {
    BYU: "Brigham Young", LSU: "Louisiana State", SMU: "Southern Methodist", USC: "Southern California",
    UNC: "North Carolina", UVA: "Virginia", Pitt: "Pittsburgh", CMU: "Central Michigan",
    JMU: "James Madison", NDSU: "North Dakota State", TCU: "Texas Christian", UTSA: "Texas-San Antonio",
    UTEP: "Texas-El Paso", UNLV: "Nevada-Las Vegas", UAB: "Alabama-Birmingham", FIU: "Florida International",
    FAU: "Florida Atlantic", NIU: "Northern Illinois", WMU: "Western Michigan", EMU: "Eastern Michigan",
    BGSU: "Bowling Green", UMass: "Massachusetts", UConn: "Connecticut"
  };
  function expandSchoolNames(label) {
    return String(label || "").replace(/\b[A-Za-z]+\b/g, function (w) {
      return Object.prototype.hasOwnProperty.call(SCHOOL_NAMES, w) ? SCHOOL_NAMES[w] : w;
    });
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
      var label = (g.display && g.display.fanatic_headline) || (g.matchup ? expandSchoolNames(g.matchup) + ", Fanatic" : "");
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

  // The /thecoverwindow/ page script picks the week's Saturday and passes it here. When an earlier
  // slate day (today or the next upcoming day, ET) has its own published page, use that day instead.
  function preferCurrentDay(list, day, has) {
    var cur = currentSlateDay(null, list, has);
    if (cur && day && cur < day) return cur;
    return day;
  }

  function updateCollegeNowLinks(list, day, folder, has) {
    var picked = preferCurrentDay(list, day, has);
    if (picked !== day) {
      var pickedFolder = collegeFolder(picked);
      if (pickedFolder) { day = picked; folder = pickedFolder; }
    }
    var heading = collegeWeekHeading(day);
    var title = document.getElementById("cfb-title");
    if (title && heading && !titleKeepsDays(title, day, list, has)) title.textContent = heading;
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
        var list = games(cfb), day = currentSlateDay(cfb, list, has), folder = collegeFolder(day);
        if (list.length && day && folder && has(folder + "/")) {
          updateCollegeNowLinks(list, day, folder, has);
        }
        if (list.length && day) syncNextLink(cfb, list, day, has);
        updateNflNowLinks(nfl, has);
      })
      .catch(function () { /* keep static now-links */ });
  }


  function dayLabel(day) {
    var d = new Date(day + "T12:00:00Z");
    var mon = MONTHS[d.getUTCMonth()].replace(/^./, function (c) { return c.toUpperCase(); });
    return WEEKDAYS[d.getUTCDay()] + " " + mon + " " + d.getUTCDate();
  }
  function plain(s) { return String(s || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim(); }

  // Keep a static two-day title ("Wednesday Dec 30 & Thursday Dec 31, 2026") when it already names
  // the chosen day and the next slate day. Otherwise let the single-day heading replace it.
  function titleKeepsDays(title, day, list, has) {
    if (!day || isSaturdayDay(day)) return false;
    var text = plain(title.textContent);
    if (text.indexOf(dayLabel(day)) < 0) return false;
    var next = nextSlateDay(null, list, has, day);
    return !!(next && text.indexOf(dayLabel(next)) >= 0);
  }

  // The "next" college link (#cw-college-next) should be the slate day after the chosen day.
  // Only rewritten when it points at a different college slate page and the right page is published.
  function syncNextLink(data, list, day, has) {
    var a = document.getElementById("cw-college-next");
    if (!a || !day) return;
    var slateHref = /^https:\/\/stories\.thecoverwindow\.com\/college\/\d{4}\/[a-z]{3}-\d{2}\/?$/;
    var next = nextSlateDay(data, list, has, day);
    // No published slate follows the current one (last bowl day, or a regular-season Saturday):
    // hide the secondary link so a past slate is never shown beside the current one.
    if (!next) {
      if (slateHref.test(a.getAttribute("href") || "")) a.hidden = true;
      return;
    }
    var folder = collegeFolder(next);
    if (!folder || !published(folder, has)) return;
    a.hidden = false;
    var cur = (a.getAttribute("href") || "").replace(/\/?$/, "/");
    if (cur === folder + "/") return;
    if (!slateHref.test(a.getAttribute("href") || "")) return;
    setLink(a, folder + "/", "College football, " + dayLabel(next) + ", " + next.slice(0, 4) + ": games");
  }

  // ---- /thecoverwindow/ game rows -------------------------------------------------
  // The page script builds #cfb-rows from the week's Saturday folder, so on a bowl week every game
  // from an earlier day loses its own Fanatic/Gambler links and falls back to "Slate stories".
  // This repairs those rows from each game's own ET day folder. Static rows are snapshotted first.
  var rowSnapshot = null;
  function snapshotRows() {
    var ul = document.getElementById("cfb-rows");
    if (!ul || rowSnapshot) return;
    var week = document.getElementById("cw-college-week");
    rowSnapshot = {
      html: ul.innerHTML,
      weekFolder: weekHrefFolder(week),
      rows: [].map.call(ul.querySelectorAll("li.row"), function (li) {
        var m = li.querySelector("a.matchup");
        return {
          matchup: plain(m && m.textContent),
          links: [].map.call(li.querySelectorAll("a[href]"), function (a) { return a.getAttribute("href"); })
        };
      })
    };
  }
  function snapshotFor(matchup) {
    if (!rowSnapshot) return null;
    var want = plain(matchup);
    for (var i = 0; i < rowSnapshot.rows.length; i++) if (rowSnapshot.rows[i].matchup === want) return rowSnapshot.rows[i];
    return null;
  }
  function directStory(href) { return /\/(fanatic|gambler)\/$/.test(String(href || "")); }

  function folderStories(locs, folder) {
    var prefix = folder + "/", out = [];
    (locs || []).forEach(function (u) {
      if (u.indexOf(prefix) !== 0) return;
      var m = /^([^/]+)\/(fanatic|gambler)\/$/.exec(u.slice(prefix.length));
      if (m) out.push({ slug: m[1], kind: m[2], url: u });
    });
    return out;
  }
  function nickname(team) {
    var parts = slugify(clean(fold(team))).split("-");
    return parts[parts.length - 1] || "";
  }
  function sideHas(side, words) {
    var toks = String(side || "").split("-");
    return words.some(function (w) { return w && toks.indexOf(w) >= 0; });
  }
  // Find this game's story inside one slate folder: exact slug first, then team id / nickname on each side
  // (story slugs spell out SMU, USC, BYU and LSU, so the feed's short names do not always match).
  function findStory(g, folder, locs, kind) {
    var stories = folderStories(locs, folder).filter(function (s) { return s.kind === kind; }), i;
    var want = gameSlugs(g);
    for (i = 0; i < stories.length; i++) if (want.indexOf(stories[i].slug) >= 0) return stories[i].url;
    var ids = Array.isArray(g.team_ids) ? g.team_ids : [];
    var awayWords = [ids[0], nickname(g.away && g.away.team)].concat(slugs(g.away && g.away.team));
    var homeWords = [ids[1], nickname(g.home && g.home.team)].concat(slugs(g.home && g.home.team));
    var hits = stories.filter(function (s) {
      var at = s.slug.indexOf("-at-");
      if (at < 0) return false;
      return sideHas(s.slug.slice(0, at), awayWords) && sideHas(s.slug.slice(at + 4), homeWords);
    });
    return hits.length === 1 ? hits[0].url : null;
  }
  function gameFolders(g, day, satFolder) {
    var out = [], d = etDay(g.kickoff_utc);
    [d, day].forEach(function (x) {
      var f = collegeFolder(x);
      if (f && out.indexOf(f) < 0) out.push(f);
    });
    if (satFolder && out.indexOf(satFolder) < 0) out.push(satFolder);
    return out;
  }
  function resolveGame(g, day, satFolder, locs) {
    var folders = gameFolders(g, day, satFolder), fan = null, gam = null;
    folders.forEach(function (f) {
      if (!fan) fan = findStory(g, f, locs, "fanatic");
      if (!gam) gam = findStory(g, f, locs, "gambler");
    });
    if (!fan && !gam) {
      var snap = snapshotFor(g.matchup);
      if (snap) snap.links.forEach(function (h) {
        if (!fan && /\/fanatic\/$/.test(h)) fan = h;
        if (!gam && /\/gambler\/$/.test(h)) gam = h;
      });
    }
    var own = collegeFolder(etDay(g.kickoff_utc) || day);
    return { fan: fan, gam: gam, main: fan || gam || (own ? own + "/" : null) };
  }

  function staticMatchupLabel(g, r) {
    if (!rowSnapshot) return null;
    var mine = [r.fan, r.gam].filter(Boolean);
    if (!mine.length) return null;
    for (var i = 0; i < rowSnapshot.rows.length; i++) {
      var row = rowSnapshot.rows[i];
      if (row.links.some(function (h) { return mine.indexOf(h) >= 0; })) return row.matchup || null;
    }
    return null;
  }

  function gameForRow(li, list) {
    var m = li.querySelector("a.matchup");
    var label = plain(m && m.textContent);
    var hrefs = rowHrefs(li);
    for (var i = 0; i < list.length; i++) if (plain(list[i].matchup) === label) return list[i];
    // Static wording can differ from the feed ("Southern Methodist" vs "SMU"): match by story link.
    var snap = rowSnapshot ? rowSnapshot.rows : [];
    for (var j = 0; j < snap.length; j++) {
      if (snap[j].matchup !== label) continue;
      hrefs = hrefs.concat(snap[j].links);
    }
    return null;
  }
  // Saturday slates: keep the page script's choice of rows, only restore direct links on rows that lost them.
  function repairRowsInPlace(ul, list, day, satFolder, locs) {
    [].forEach.call(ul.querySelectorAll("li.row"), function (li) {
      if (rowHrefs(li).some(directStory)) return;
      var g = gameForRow(li, list);
      if (!g) return;
      var r = resolveGame(g, day, satFolder, locs);
      if (!r.fan && !r.gam) return;
      var m = li.querySelector("a.matchup");
      if (m) m.setAttribute("href", r.fan || r.gam);
      var box = li.querySelector(".row-links");
      if (!box) return;
      [].slice.call(box.querySelectorAll("a.link")).forEach(function (a) {
        if (a.textContent.trim() === "Slate stories") a.remove();
      });
      if (r.fan) box.appendChild(makeLink(r.fan, "Fanatic story"));
      if (r.gam) box.appendChild(makeLink(r.gam, "Gambler story (21+)"));
    });
  }
  // The page script writes feed matchups (and "matchup, Fanatic" featured labels) straight into the page,
  // so normalize those labels too, not only the rows this script builds.
  function normalizeRenderedLabels() {
    var nodes = [].slice.call(document.querySelectorAll("#cfb-rows a.matchup, #cw-featured-0 span, #cw-featured-1 span, #cw-featured-2 span"));
    ["cw-featured-0", "cw-featured-1", "cw-featured-2"].forEach(function (id) {
      var a = document.getElementById(id);
      if (a && !a.querySelector("span")) nodes.push(a);
    });
    nodes.forEach(function (n) {
      var before = n.textContent, after = expandSchoolNames(before);
      if (after !== before) n.textContent = after;
    });
  }

  // Featured links: keep curated ones that belong to the chosen slate day. Replace or refill any that point
  // at another day (or were hidden because the old slug lookup missed spelled-out names like SMU/BYU).
  function refreshFeatured(data, list, day, locs, has) {
    var slots = [0, 1, 2].map(function (i) { return document.getElementById("cw-featured-" + i); });
    if (!slots.some(Boolean) || !day) return;
    var folder = collegeFolder(day);
    var days = [day];
    if (!isSaturdayDay(day)) {
      var next = nextSlateDay(data, list, has, day);
      if (next) days.push(next);
    }
    var okFolders = days.map(collegeFolder);
    function belongs(a) {
      var h = (a && a.getAttribute("href")) || "";
      return okFolders.some(function (f) { return f && h.indexOf(f + "/") === 0 && directStory(h); });
    }
    var kept = [], stale = [];
    slots.forEach(function (a) {
      if (!a) return;
      if (!a.hidden && belongs(a)) kept.push(a.getAttribute("href"));
      else stale.push(a);
    });
    if (!stale.length) return;
    var pool = [];
    list.forEach(function (g) {
      var gd = etDay(g.kickoff_utc);
      if (isSaturdayDay(day) ? false : days.indexOf(gd) < 0) return;
      var r = resolveGame(g, day, collegeFolder(saturday(data)), locs);
      if (!r.fan || kept.indexOf(r.fan) >= 0) return;
      if (pool.some(function (x) { return x.href === r.fan; })) return;
      pool.push({ href: r.fan, text: (g.display && g.display.fanatic_headline) || (expandSchoolNames(g.matchup) + ", Fanatic"), kickoff_utc: g.kickoff_utc || "" });
    });
    // Prefer later kickoffs, same as the original featured rule, then show in kickoff order.
    pool.sort(byKickoff);
    pool = pool.slice(Math.max(0, pool.length - stale.length)).sort(byKickoff);
    stale.forEach(function (a, i) {
      if (!pool[i]) { a.hidden = true; return; }
      a.hidden = false;
      setLink(a, pool[i].href, pool[i].text);
    });
  }

  function makeLink(href, text) {
    var a = document.createElement("a");
    a.className = "link"; a.target = "_blank"; a.rel = "noopener"; a.href = href;
    var span = document.createElement("span");
    span.textContent = text;
    a.appendChild(span);
    return a;
  }
  function makeRow(g, r) {
    var li = document.createElement("li"), main = document.createElement("div"), links = document.createElement("div");
    li.className = "row";
    var m = document.createElement("a");
    m.className = "matchup"; m.target = "_blank"; m.rel = "noopener";
    m.href = r.main; m.textContent = expandSchoolNames(staticMatchupLabel(g, r) || g.matchup);
    main.appendChild(m);
    if (g.kickoff_et) {
      var meta = document.createElement("p");
      meta.className = "meta"; meta.textContent = g.kickoff_et;
      main.appendChild(meta);
    }
    li.appendChild(main);
    links.className = "row-links";
    if (r.fan) links.appendChild(makeLink(r.fan, "Fanatic story"));
    if (r.gam) links.appendChild(makeLink(r.gam, "Gambler story (21+)"));
    if (!r.fan && !r.gam) links.appendChild(makeLink(r.main, "Slate stories"));
    li.appendChild(links);
    return li;
  }

  function rowHrefs(li) {
    return [].map.call(li.querySelectorAll("a[href]"), function (a) { return a.getAttribute("href"); });
  }
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    return a.every(function (x, i) { return x === b[i]; });
  }
  // Rows are right when they list exactly the wanted games, in kickoff order, and each row carries
  // the direct Fanatic/Gambler links resolved for that game (or, when none exist, its own slate page).
  function rowsAreWrong(ul, resolved) {
    var rows = [].slice.call(ul.querySelectorAll("li.row"));
    if (rows.length !== resolved.length) return true;
    for (var i = 0; i < resolved.length; i++) {
      var r = resolved[i].r, hrefs = rowHrefs(rows[i]);
      var links = [].map.call(rows[i].querySelectorAll(".row-links a[href]"), function (a) { return a.getAttribute("href"); }).sort();
      if (r.fan || r.gam) {
        var want = [r.fan, r.gam].filter(Boolean).sort();
        if (!sameSet(links, want)) return true;
      } else if (!hrefs.length || hrefs.some(function (h) { return h !== r.main; })) {
        return true;
      }
      var m = rows[i].querySelector("a.matchup");
      if (!m || (r.fan || r.gam) && m.getAttribute("href") !== (r.fan || r.gam)) return true;
    }
    return false;
  }

  function repairRows(data, locs) {
    var ul = document.getElementById("cfb-rows");
    if (!ul || !locs || !locs.length) return;
    var has = hasFromList(locs);
    var list = games(data);
    if (!list.length) return;
    var day = currentSlateDay(data, list, has);
    if (!day) return;
    var sat = saturday(data), satFolder = collegeFolder(sat);
    var days = [day];
    if (!isSaturdayDay(day)) {
      var next = nextSlateDay(data, list, has, day);
      if (next) days.push(next);
    }
    var wanted;
    if (isSaturdayDay(day)) {
      // Regular week: every game of the feed lives under the Saturday page. Leave the page script's rows alone
      // unless they lost their direct links.
      wanted = list.filter(function (g) {
        var t = Date.parse(g.kickoff_utc);
        return isNaN(t) || t >= Date.now() || etDay(g.kickoff_utc) >= day;
      });
    } else {
      wanted = list.filter(function (g) { return days.indexOf(etDay(g.kickoff_utc)) >= 0; });
    }
    if (!wanted.length) return;
    syncNextLink(data, list, day, has);
    if (isSaturdayDay(day)) {
      // Only step in when a row shows no direct story link at all.
      var bad = [].some.call(ul.querySelectorAll("li.row"), function (li) {
        return ![].some.call(li.querySelectorAll("a[href]"), function (a) { return directStory(a.getAttribute("href")); });
      });
      if (bad) repairRowsInPlace(ul, list, day, satFolder, locs);
      refreshFeatured(data, list, day, locs, has);
      normalizeRenderedLabels();
      return;
    }
    var resolved = wanted.map(function (g) { return { g: g, r: resolveGame(g, day, satFolder, locs) }; });
    refreshFeatured(data, list, day, locs, has);
    normalizeRenderedLabels();
    if (!isSaturdayDay(day) && !rowsAreWrong(ul, resolved)) return;
    var missing = resolved.filter(function (x) { return !x.r.fan && !x.r.gam; }).length;
    // If the feed/sitemap cannot give direct links and the static rows are for this slate and have them, restore static.
    if (missing && rowSnapshot && rowSnapshot.weekFolder === collegeFolder(day)) {
      var snapDirect = rowSnapshot.rows.length && rowSnapshot.rows.every(function (r) { return r.links.some(directStory); });
      if (snapDirect) {
        if (ul.innerHTML !== rowSnapshot.html) ul.innerHTML = rowSnapshot.html;
        removeShowAll(ul);
        return;
      }
    }
    if (missing === resolved.length && rowSnapshot && ul.innerHTML === rowSnapshot.html) return;
    ul.innerHTML = "";
    resolved.forEach(function (x) { ul.appendChild(makeRow(x.g, x.r)); });
    normalizeRenderedLabels();
    removeShowAll(ul);
    if (ul.children.length > 8) {
      var kids = ul.children;
      for (var j = 8; j < kids.length; j++) kids[j].hidden = true;
      var b = document.createElement("button");
      b.type = "button"; b.className = "btn show-all";
      b.textContent = "Show all " + kids.length + " college games";
      b.addEventListener("click", function () { for (var k = 0; k < kids.length; k++) kids[k].hidden = false; b.remove(); });
      ul.parentNode.appendChild(b);
    }
  }
  function removeShowAll(ul) {
    var parent = ul.parentNode;
    if (!parent) return;
    [].slice.call(parent.querySelectorAll("button.show-all")).forEach(function (b) { b.remove(); });
  }

  function watchRows(data, locs) {
    var ul = document.getElementById("cfb-rows");
    if (!ul) return;
    var busy = false;
    var run = function () {
      if (busy) return;
      busy = true;
      try { repairRows(data, locs); } catch (e) { /* keep whatever is rendered */ }
      busy = false;
    };
    run();
    if (typeof MutationObserver === "function") {
      var mo = new MutationObserver(function () { run(); });
      mo.observe(ul.parentNode || ul, { childList: true, subtree: true });
    }
    // The page script renders after its own fetches; re-check for a short while in case no mutation follows.
    [400, 1200, 3000, 6000].forEach(function (ms) { setTimeout(run, ms); });
  }

  function bootRows() {
    if (!document.getElementById("cfb-rows")) return;
    snapshotRows();
    var sitemap = loadSitemap(STORIES + "/sitemap.xml").catch(function () { return null; });
    Promise.all([getJson("games.json"), sitemap]).then(function (res) {
      if (!res[1] || !res[1].length) return; // sitemap unknown: never replace static rows
      watchRows(res[0], res[1]);
    }).catch(function () { /* feed failed: keep static or page-script rows */ });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootRows);
  else bootRows();

  root.CWCurrent = {
    STORIES: STORIES,
    typographWeek: typographWeek,
    collegeWeekHeading: collegeWeekHeading,
    games: games,
    saturday: saturday,
    currentSlateDay: currentSlateDay,
    etDay: etDay,
    collegeFolder: collegeFolder,
    updateCollegeNowLinks: updateCollegeNowLinks,
    updateNflNowLinks: updateNflNowLinks,
    hasFromList: hasFromList,
    boot: boot
  };
})(window);
