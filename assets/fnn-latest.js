/* FNN "Today's Paper" block on richdiskin.com/fnn/.
   Hydrates the static fallback from stories.fnnfakenewsnetwork.com (Today's Paper page,
   then the RSS feed). Fetched copy is applied with textContent only. Never writes innerHTML.
   Updates on a newer edition, or a same-day re-edition with a different story list.
   Fails safe: on any error, a bad shape, an older edition, or a same-day edition with the
   same stories, the static block is left exactly as published. */
(function (root) {
  var HOST = "stories.fnnfakenewsnetwork.com";
  var ORIGIN = "https://" + HOST;
  var PAPER = ORIGIN + "/todays-paper/";
  var FEED = ORIGIN + "/feed.xml";
  var MAX = 3;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var BANNED = /\b(fictional|AI-generated|cute|darling|sweetie|precious|lovely|honey|average|UTC|desks?|handicappers?|gorgeous|pearls|TBA|babe)\b|bless your heart/i;

  function text(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  // Only https://stories.fnnfakenewsnetwork.com/story/... (no credentials, no port). Returns href or "".
  function safeStoryUrl(href) {
    var u;
    try { u = new URL(String(href || ""), ORIGIN + "/"); } catch (e) { return ""; }
    if (u.protocol !== "https:" || u.hostname !== HOST || u.port || u.username || u.password) return "";
    if (!/^\/story\/[a-z0-9][a-z0-9-]*\/?$/.test(u.pathname)) return "";
    u.search = ""; u.hash = "";
    return u.href;
  }

  // ISO date (YYYY-MM-DD) from parts, or "" if not a real date.
  function isoFrom(y, m, d) {
    var dt = new Date(Date.UTC(y, m, d, 12));
    if (isNaN(dt.getTime()) || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m || dt.getUTCDate() !== d) return "";
    return y + "-" + pad(m + 1) + "-" + pad(d);
  }
  // "Monday, November 30, 2026" -> "2026-11-30"
  function isoFromDateLine(s) {
    var m = /(?:^|,\s*|\s)(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\s*$/.exec(text(s));
    if (!m) return "";
    return isoFrom(parseInt(m[3], 10), MONTHS.indexOf(m[1]), parseInt(m[2], 10));
  }
  // RFC 822 pubDate "Mon, 30 Nov 2026 04:49:17 -0500" -> "2026-11-30" (the publisher's own calendar day).
  function isoFromPubDate(s) {
    var m = /^\s*(?:[A-Za-z]{3},\s*)?(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\b/.exec(String(s || ""));
    if (!m) return "";
    var mi = SHORT.indexOf(m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase());
    if (mi < 0) return "";
    return isoFrom(parseInt(m[3], 10), mi, parseInt(m[1], 10));
  }
  function parts(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return null;
    var y = +m[1], mo = +m[2] - 1, d = +m[3];
    return { y: y, m: mo, d: d, wd: new Date(Date.UTC(y, mo, d, 12)).getUTCDay() };
  }
  // Same style as the static block: "Monday, November 30, 2026"
  function longDate(iso) { var p = parts(iso); return p ? WEEKDAYS[p.wd] + ", " + MONTHS[p.m] + " " + p.d + ", " + p.y : ""; }
  // "Nov. 30, 2026" (May has no period, as in AP style)
  function shortDate(iso) {
    var p = parts(iso);
    if (!p) return "";
    var mon = MONTHS[p.m].length <= 4 ? MONTHS[p.m] : SHORT[p.m] + ".";
    return mon + " " + p.d + ", " + p.y;
  }
  function todayIso(now) {
    var d = now || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function addDays(iso, n) {
    var p = parts(iso);
    if (!p) return "";
    var dt = new Date(Date.UTC(p.y, p.m, p.d + n, 12));
    return dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate());
  }

  function cleanItems(raw) {
    var out = [], seen = {};
    (raw || []).forEach(function (it) {
      if (out.length >= MAX || !it) return;
      var href = safeStoryUrl(it.href), hed = text(it.hed), kicker = text(it.kicker), dek = text(it.dek);
      if (!href || !hed || seen[href]) return;
      if (BANNED.test(kicker) || BANNED.test(hed)) return;
      if (BANNED.test(dek)) dek = "";
      seen[href] = 1;
      out.push({ href: href, hed: hed, kicker: kicker, dek: dek });
    });
    return out;
  }

  // Today's Paper page -> {iso, items}. Parsed as an inert document (scripts never run); read as text only.
  function fromPaperHtml(html, DP) {
    var doc = new (DP || root.DOMParser)().parseFromString(String(html || ""), "text/html");
    var sec = doc.getElementById("todays-paper");
    if (!sec) return null;
    var dl = sec.querySelector("small.tpd");
    var iso = isoFromDateLine(dl && dl.textContent);
    var raw = [];
    var cards = sec.querySelectorAll("a.card");
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i], k = c.querySelector(".k"), h = c.querySelector("h3"), dk = c.querySelector(".dk");
      raw.push({ href: c.getAttribute("href"), kicker: k && k.textContent, hed: h && h.textContent, dek: dk && dk.textContent });
    }
    return { iso: iso, items: cleanItems(raw) };
  }

  // RSS feed -> {iso, items} for the newest publish day in the feed. No kickers in RSS.
  function fromFeedXml(xml, DP) {
    var doc = new (DP || root.DOMParser)().parseFromString(String(xml || ""), "application/xml");
    if (doc.getElementsByTagName("parsererror").length) return null;
    var nodes = doc.getElementsByTagName("item"), rows = [], best = "";
    function kid(n, tag) { var e = n.getElementsByTagName(tag)[0]; return e ? e.textContent : ""; }
    for (var i = 0; i < nodes.length; i++) {
      var iso = isoFromPubDate(kid(nodes[i], "pubDate"));
      if (!iso) continue;
      rows.push({ iso: iso, href: text(kid(nodes[i], "link")), hed: kid(nodes[i], "title"), dek: kid(nodes[i], "description"), kicker: "" });
      if (iso > best) best = iso;
    }
    if (!best) return null;
    return { iso: best, items: cleanItems(rows.filter(function (r) { return r.iso === best; })) };
  }

  function staticIso(note, list) {
    var iso = note && note.getAttribute("data-edition");
    if (iso && parts(iso)) return iso;
    var t = list && list.querySelector("time[datetime]");
    iso = t && t.getAttribute("datetime");
    return iso && parts(iso) ? iso : "";
  }

  function hrefsOf(list) {
    var out = [], as = list ? list.querySelectorAll("li > a[href]") : [];
    for (var i = 0; i < as.length; i++) out.push(safeStoryUrl(as[i].getAttribute("href")) || as[i].getAttribute("href"));
    return out;
  }

  // Valid, not from the future (one day of slack for time zones), and either a newer edition or a
  // same-day re-edition with a different story list (e.g. a new lead mid-day). Never an older date.
  function acceptable(data, current, today, currentHrefs) {
    if (!data || !data.iso || !parts(data.iso)) return false;
    if (!data.items || !data.items.length) return false;
    if (!current) return false;
    if (today && data.iso > addDays(today, 1)) return false;
    if (data.iso > current) return true;
    if (data.iso < current) return false;
    var cur = currentHrefs || [], next = data.items.map(function (it) { return it.href; });
    if (next.length < Math.min(MAX, cur.length)) return false; // a thinner same-day list is not a re-edition
    return next.join("\n") !== cur.join("\n");
  }

  function build(doc, data) {
    var frag = doc.createDocumentFragment(), short = shortDate(data.iso);
    data.items.forEach(function (it) {
      var li = doc.createElement("li"), a = doc.createElement("a");
      a.setAttribute("href", it.href);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
      function span(cls, val) { var s = doc.createElement("span"); s.className = cls; s.textContent = val; a.appendChild(s); }
      if (it.kicker) span("kicker", it.kicker);
      var t = doc.createElement("time");
      t.setAttribute("datetime", data.iso);
      t.textContent = short;
      a.appendChild(t);
      span("desk-hed", it.hed);
      if (it.dek) span("desk-deck", it.dek);
      li.appendChild(a);
      frag.appendChild(li);
    });
    return frag;
  }

  // Returns true when the block was replaced.
  function apply(doc, data, now) {
    var note = doc.getElementById("fnn-latest-note"), list = doc.getElementById("fnn-latest-list");
    if (!note || !list) return false;
    if (!acceptable(data, staticIso(note, list), todayIso(now), hrefsOf(list))) return false;
    var frag = build(doc, data); // build fully before touching the page
    while (list.firstChild) list.removeChild(list.firstChild);
    list.appendChild(frag);
    note.setAttribute("data-edition", data.iso);
    note.textContent = longDate(data.iso) + " edition. Headlines from Today's Paper. Check the receipts on each story.";
    return true;
  }

  function get(url) {
    return root.fetch(url, { cache: "no-cache", credentials: "omit", redirect: "error" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    });
  }

  function boot() {
    if (!root.fetch || !root.DOMParser || !root.URL) return Promise.resolve(false);
    var doc = root.document;
    function tryFeed() {
      return get(FEED).then(function (x) { return apply(doc, fromFeedXml(x)); });
    }
    // Use the feed only when Today's Paper itself is unavailable or unreadable, so a readable
    // paper that is already current is never overridden by the feed's order.
    return get(PAPER)
      .then(function (h) {
        var d = fromPaperHtml(h);
        if (d && d.iso && d.items.length) return apply(doc, d);
        return tryFeed();
      }, function () { return tryFeed(); })
      .catch(function () { return false; /* keep the static block */ });
  }

  root.FNNLatest = {
    safeStoryUrl: safeStoryUrl,
    isoFromDateLine: isoFromDateLine,
    isoFromPubDate: isoFromPubDate,
    longDate: longDate,
    shortDate: shortDate,
    fromPaperHtml: fromPaperHtml,
    fromFeedXml: fromFeedXml,
    acceptable: acceptable,
    apply: apply,
    boot: boot
  };
  if (root.document && !root.FNN_LATEST_NO_BOOT) {
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})(window);
