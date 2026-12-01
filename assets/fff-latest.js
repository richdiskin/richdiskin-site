/* Faith Family Freedom selection on richdiskin.com/faithfamilyfreedom/.
   Hydrates the static fallback daily from https://stories.fnnfakenewsnetwork.com/faith-family-freedom/.
   Fetched copy is applied with textContent only. Never writes innerHTML.
   Fails safe: on any error, a bad shape, an older edition, or a same-day edition with the same
   story list, the static selection is left exactly as published. The vows story stays the lead while it is
   in the source's selection. Art is shown only where the source pairs it with that story
   (a card image from the Faith Family Freedom art folder, with its credit), or where the static
   page already paired art with the same story. No scripture or prayer is attached to stories. */
(function (root) {
  var HOST = "stories.fnnfakenewsnetwork.com";
  var ORIGIN = "https://" + HOST;
  var SRC = ORIGIN + "/faith-family-freedom/";
  var ART_HOST = "richdiskin.github.io";
  var ART_PATH = /^\/fnn-data\/assets\/fff\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpe?g|png|webp)$/;
  var PIN = "diskin-sixtieth";
  var MORE = 8;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var BANNED = /\b(fictional|AI-generated|cute|darling|sweetie|precious|lovely|honey|average|UTC|desks?|handicappers?|gorgeous|pearls|TBA|babe)\b|bless your heart/i;

  function text(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function safeStoryUrl(href) {
    var u;
    try { u = new URL(String(href || ""), ORIGIN + "/"); } catch (e) { return ""; }
    if (u.protocol !== "https:" || u.hostname !== HOST || u.port || u.username || u.password) return "";
    if (!/^\/story\/[a-z0-9][a-z0-9-]*\/?$/.test(u.pathname)) return "";
    u.search = ""; u.hash = "";
    return u.href;
  }
  function safeArtUrl(src) {
    var u;
    try { u = new URL(String(src || "")); } catch (e) { return ""; }
    if (u.protocol !== "https:" || u.hostname !== ART_HOST || u.port || u.username || u.password || u.search || u.hash) return "";
    return ART_PATH.test(u.pathname) ? u.href : "";
  }
  function slugOf(url) { var m = /\/story\/([a-z0-9-]+)\/?$/.exec(url || ""); return m ? m[1] : ""; }

  function isoFrom(y, m, d) {
    var dt = new Date(Date.UTC(y, m, d, 12));
    if (isNaN(dt.getTime()) || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m || dt.getUTCDate() !== d) return "";
    return y + "-" + pad(m + 1) + "-" + pad(d);
  }
  // "... Monday, November 30, 2026" -> "2026-11-30"
  function isoFromDateLine(s) {
    var m = /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\s*$/.exec(text(s));
    return m ? isoFrom(parseInt(m[3], 10), MONTHS.indexOf(m[1]), parseInt(m[2], 10)) : "";
  }
  function parts(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return null;
    var y = +m[1], mo = +m[2] - 1, d = +m[3];
    return { y: y, m: mo, d: d, wd: new Date(Date.UTC(y, mo, d, 12)).getUTCDay() };
  }
  function longDate(iso) { var p = parts(iso); return p ? WEEKDAYS[p.wd] + ", " + MONTHS[p.m] + " " + p.d + ", " + p.y : ""; }
  function todayIso(now) { var d = now || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function addDays(iso, n) {
    var p = parts(iso); if (!p) return "";
    var dt = new Date(Date.UTC(p.y, p.m, p.d + n, 12));
    return dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate());
  }

  // Source page -> {iso, lead, more}. Parsed as an inert document; read as text only.
  function fromSourceHtml(html, DP) {
    var doc = new (DP || root.DOMParser)().parseFromString(String(html || ""), "text/html");
    var sec = doc.getElementById("faith-family-freedom");
    if (!sec) return null;
    var iso = "", ks = doc.querySelectorAll(".top .k, .top span");
    for (var i = 0; i < ks.length && !iso; i++) {
      var t = text(ks[i].textContent);
      if (/^Edition updated\b/i.test(t)) iso = isoFromDateLine(t);
    }
    var cards = sec.querySelectorAll("a.card"), items = [], seen = {};
    for (var j = 0; j < cards.length; j++) {
      var c = cards[j], href = safeStoryUrl(c.getAttribute("href"));
      var k = c.querySelector(".k"), h = c.querySelector("h3"), d = c.querySelector(".dk");
      var kicker = text(k && k.textContent), hed = text(h && h.textContent), dek = text(d && d.textContent);
      if (!href || !hed || seen[href]) continue;
      if (BANNED.test(kicker) || BANNED.test(hed)) continue;
      if (BANNED.test(dek)) dek = "";
      var art = null, img = c.querySelector("img"), cap = c.querySelector("figcaption");
      if (img) {
        var src = safeArtUrl(img.getAttribute("src")), credit = text(cap && cap.textContent);
        if (src && !BANNED.test(credit)) art = { src: src, alt: text(img.getAttribute("alt")), credit: credit };
      }
      seen[href] = 1;
      items.push({ href: href, kicker: kicker, hed: hed, dek: dek, art: art });
    }
    if (!items.length) return { iso: iso, lead: null, more: [] };
    var lead = items[0];
    for (var x = 0; x < items.length; x++) if (slugOf(items[x].href) === PIN) { lead = items[x]; break; }
    return { iso: iso, lead: lead, more: items.filter(function (it) { return it !== lead; }).slice(0, MORE) };
  }

  // Art the static page already pairs with a story, keyed by story URL.
  function staticArt(doc) {
    var map = {}, arts = doc.querySelectorAll("#fff-lead, #fff-list article[data-story]");
    for (var i = 0; i < arts.length; i++) {
      var a = arts[i], href = safeStoryUrl(a.getAttribute("data-story")), img = a.querySelector("img"), cr = a.querySelector(".fff-credit");
      if (!href || !img) continue;
      var src = img.getAttribute("src");
      var abs = src ? new URL(src, doc.baseURI || "https://www.richdiskin.com/").href : "";
      if (abs) map[href] = { src: abs, alt: img.getAttribute("alt") || "", credit: text(cr && cr.textContent), w: img.getAttribute("width"), h: img.getAttribute("height") };
    }
    return map;
  }

  function currentHrefs(doc) {
    var out = [], arts = doc.querySelectorAll("#fff-lead, #fff-list article[data-story]");
    for (var i = 0; i < arts.length; i++) out.push(safeStoryUrl(arts[i].getAttribute("data-story")) || arts[i].getAttribute("data-story"));
    return out;
  }

  // Valid, not from the future, and either a newer edition or a same-day re-edition whose story
  // list (lead first) differs. Never an older date.
  function acceptable(data, current, today, cur) {
    if (!data || !data.iso || !parts(data.iso) || !data.lead) return false;
    if (!data.more || data.more.length < 2) return false;
    if (!current) return false;
    if (today && data.iso > addDays(today, 1)) return false;
    if (data.iso > current) return true;
    if (data.iso < current) return false;
    cur = cur || [];
    var next = [data.lead.href].concat(data.more.map(function (it) { return it.href; }));
    if (next.length < Math.min(1 + MORE, cur.length)) return false; // a thinner same-day list is not a re-edition
    return next.join("\n") !== cur.join("\n");
  }

  function el(doc, tag, cls, txt) { var e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function link(doc, href, cls) {
    var a = doc.createElement("a");
    a.setAttribute("href", href); a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer");
    if (cls) a.className = cls;
    return a;
  }
  function story(doc, it, art, isLead) {
    var article = el(doc, "article", isLead ? "fff-lead" : "fff-card");
    if (isLead) article.id = "fff-lead";
    article.setAttribute("data-story", it.href);
    if (art) {
      var ia = link(doc, it.href); ia.setAttribute("tabindex", "-1"); ia.setAttribute("aria-hidden", "true");
      var img = doc.createElement("img");
      img.setAttribute("src", art.src); img.setAttribute("alt", art.alt);
      img.setAttribute("width", art.w || (isLead ? "1600" : "1200")); img.setAttribute("height", art.h || (isLead ? "900" : "800"));
      if (!isLead) img.setAttribute("loading", "lazy");
      ia.appendChild(img); article.appendChild(ia);
    }
    var body = el(doc, "div", isLead ? "fff-lead-body" : "fff-card-body");
    if (it.kicker) body.appendChild(el(doc, "p", "fff-kicker", it.kicker));
    var h3 = doc.createElement("h3"), ha = link(doc, it.href); ha.textContent = it.hed; h3.appendChild(ha); body.appendChild(h3);
    if (it.dek) body.appendChild(el(doc, "p", "fff-deck", it.dek));
    if (art && art.credit) body.appendChild(el(doc, "p", "fff-credit", art.credit));
    var go = link(doc, it.href, "fff-go"); go.appendChild(doc.createTextNode("Read with gratitude "));
    var arrow = el(doc, "span", null, "\u2192"); arrow.setAttribute("aria-hidden", "true"); go.appendChild(arrow);
    body.appendChild(go);
    article.appendChild(body);
    return article;
  }

  // Returns true when the selection was replaced.
  function apply(doc, data, now) {
    var upd = doc.getElementById("fff-updated"), lead = doc.getElementById("fff-lead"), list = doc.getElementById("fff-list");
    if (!upd || !lead || !list || !lead.parentNode) return false;
    if (!acceptable(data, upd.getAttribute("data-edition"), todayIso(now), currentHrefs(doc))) return false;
    var known = staticArt(doc);
    function artFor(it) { return it.art || known[it.href] || null; }
    // Build everything first, then swap.
    var newLead = story(doc, data.lead, artFor(data.lead), true);
    var frag = doc.createDocumentFragment();
    data.more.forEach(function (it) { var li = doc.createElement("li"); li.appendChild(story(doc, it, artFor(it), false)); frag.appendChild(li); });
    lead.parentNode.replaceChild(newLead, lead);
    while (list.firstChild) list.removeChild(list.firstChild);
    list.appendChild(frag);
    upd.setAttribute("data-edition", data.iso);
    upd.textContent = "Updated " + longDate(data.iso);
    return true;
  }

  function boot() {
    if (!root.fetch || !root.DOMParser || !root.URL) return Promise.resolve(false);
    return root.fetch(SRC, { cache: "no-cache", credentials: "omit", redirect: "error" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (h) { return apply(root.document, fromSourceHtml(h)); })
      .catch(function () { return false; /* keep the static selection */ });
  }

  root.FFFLatest = {
    safeStoryUrl: safeStoryUrl, safeArtUrl: safeArtUrl, isoFromDateLine: isoFromDateLine,
    longDate: longDate, acceptable: acceptable, fromSourceHtml: fromSourceHtml, apply: apply, boot: boot
  };
  if (root.document && !root.FFF_LATEST_NO_BOOT) {
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})(window);
