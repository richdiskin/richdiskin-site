/* Faith Family Freedom selection on richdiskin.com/faithfamilyfreedom/.
   Hydrates the static fallback daily from https://stories.fnnfakenewsnetwork.com/faith-family-freedom/.
   Fetched copy is applied with textContent only. Never writes innerHTML.
   Fails safe: on any error, a bad shape, an older edition, or a same-day edition with the same
   story list, the static selection is left exactly as published. The vows story stays the lead while it is
   in the source's selection. Art is shown only where the source pairs it with that story
   (a card image from the Faith Family Freedom art folder, with its credit), or where the static
   page already paired art with the same story.
   Scripture reuses FNN's verified pairings and verse gate (fff_art.json + kjv.json, embedded below
   by tools/sync_fff.py --embed): exact KJV only, each citation once per block, a verse only on its
   slug- or category-matched story, and the banner citation (Psalm 136:1) reserved. The pinned vows
   lead keeps its own Mark 10:9 and the prayer for Richard and Betty. */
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
  var BANNER_CITE = "Psalm 136:1";
  var VOWS_VERSE = { verse: "What therefore God hath joined together, let not man put asunder.", cite: "Mark 10:9" };
  var VOWS_PRAYER = "Father, bless Richard and Betty. Keep the love You joined sixty years ago faithful to the end. Amen.";
  /* pairs:start (generated from FNN's lib/fff_art.json and lib/kjv.json by tools/sync_fff.py --embed) */
  var PAIRS = {"alias": {"charlie kirk": "charlie kirk reflection", "freedom docket": "religious liberty", "gen z and the church": "revival", "gen z revival": "revival", "revival watch": "revival", "young leaders of faith": "young christian leaders"}, "category": {"charlie kirk reflection": {"cite": "1 Peter 3:15", "verse": "Be ready always to give an answer to every man that asketh you a reason of the hope that is in you with meekness and fear."}, "persecuted church": {"cite": "Psalm 46:1", "verse": "God is our refuge and strength, a very present help in trouble."}, "revival": {"cite": "Psalm 27:4", "verse": "One thing have I desired of the LORD, that will I seek after; that I may dwell in the house of the LORD all the days of my life, to behold the beauty of the LORD, and to enquire in his temple."}, "young christian leaders": {"cite": "Micah 6:8", "verse": "What doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?"}}, "slug": {"bishops-new-generation-of-seekers": {"cite": "Psalm 27:4", "verse": "One thing have I desired of the LORD, that will I seek after; that I may dwell in the house of the LORD all the days of my life, to behold the beauty of the LORD, and to enquire in his temple."}, "cam-little-be-where-my-feet-are": {"cite": "Micah 6:8", "verse": "What doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?"}, "eley-seventy-years-love-trust-compromise": {"cite": "Ecclesiastes 4:12", "verse": "And if one prevail against him, two shall withstand him; and a threefold cord is not quickly broken."}, "goodwin-no-one-is-left-behind": {"cite": "Psalm 68:6", "verse": "God setteth the solitary in families."}, "kanya-phonesay-god-will-not-abandon-us": {"cite": "Romans 12:21", "verse": "Be not overcome of evil, but overcome evil with good."}, "kirk-answering-a-person": {"cite": "1 Peter 3:15", "verse": "Be ready always to give an answer to every man that asketh you a reason of the hope that is in you with meekness and fear."}, "perrotta-the-miracle-is-her": {"cite": "Psalm 139:14", "verse": "I will praise thee; for I am fearfully and wonderfully made: marvellous are thy works; and that my soul knoweth right well."}, "st-louis-archdiocese-communion-detainees": {"cite": "Matthew 25:36", "verse": "I was in prison, and ye came unto me."}, "syria-patriarchs-not-scapegoats": {"cite": "Psalm 46:1", "verse": "God is our refuge and strength, a very present help in trouble."}}};
  var KJV = {"1 Peter 3:15": "But sanctify the Lord God in your hearts: and be ready always to give an answer to every man that asketh you a reason of the hope that is in you with meekness and fear:", "Ecclesiastes 4:12": "And if one prevail against him, two shall withstand him; and a threefold cord is not quickly broken.", "Mark 10:9": "What therefore God hath joined together, let not man put asunder.", "Matthew 25:36": "Naked, and ye clothed me: I was sick, and ye visited me: I was in prison, and ye came unto me.", "Micah 6:8": "He hath shewed thee, O man, what is good; and what doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?", "Psalm 136:1": "O give thanks unto the LORD; for he is good: for his mercy endureth for ever.", "Psalm 139:14": "I will praise thee; for I am fearfully and wonderfully made: marvellous are thy works; and that my soul knoweth right well.", "Psalm 27:4": "One thing have I desired of the LORD, that will I seek after; that I may dwell in the house of the LORD all the days of my life, to behold the beauty of the LORD, and to enquire in his temple.", "Psalm 46:1": "God is our refuge and strength, a very present help in trouble.", "Psalm 68:6": "God setteth the solitary in families: he bringeth out those which are bound with chains: but the rebellious dwell in a dry land.", "Romans 12:21": "Be not overcome of evil, but overcome evil with good."};
  /* pairs:end */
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
    if (!ART_PATH.test(u.pathname)) return "";
    // Serve FNN art from richdiskin.com itself (mirrored under /assets/fff/).
    return "/assets/fff/" + u.pathname.split("/").pop();
  }
  function slugOf(url) { var m = /\/story\/([a-z0-9-]+)\/?$/.exec(url || ""); return m ? m[1] : ""; }

  // FNN's verse gate: the verse must be a contiguous excerpt of the stored exact KJV text.
  function vnorm(v) {
    return String(v || "").replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim().toLowerCase().replace(/[\s.,;:!?]+$/, "");
  }
  function exactKjv(verse, cite) {
    var k = KJV[cite];
    return !!(k && verse && vnorm(k).indexOf(vnorm(verse)) !== -1);
  }
  function normKicker(k) {
    k = String(k || "").toLowerCase().replace(/\s+/g, " ").trim().replace(/^the /, "");
    return Object.prototype.hasOwnProperty.call(PAIRS.alias, k) ? PAIRS.alias[k] : k;
  }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; }
  function pairing(it) {
    var slug = slugOf(it.href);
    if (slug === PIN) return VOWS_VERSE;
    return own(PAIRS.slug, slug) || own(PAIRS.category, normKicker(it.kicker)) || null;
  }
  // Lead first, then the list in order; a citation already used (banner included) is not repeated.
  function assignVerses(items, reserved) {
    var used = {};
    used[BANNER_CITE] = 1;
    (reserved || []).forEach(function (c) { used[c] = 1; });
    items.forEach(function (it) {
      var v = pairing(it);
      it.verse = null;
      if (v && v.cite && !used[v.cite] && exactKjv(v.verse, v.cite)) { it.verse = { verse: v.verse, cite: v.cite }; used[v.cite] = 1; }
    });
  }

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
      var src = img.getAttribute("src") || "";
      var abs = src ? new URL(src, doc.baseURI || "https://www.richdiskin.com/").href : "";
      if (/^https:\/\/richdiskin\.github\.io\//.test(abs)) abs = safeArtUrl(abs);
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
      if (isLead) article.appendChild(el(doc, "p", "fff-credit fff-lead-credit", "Photo: Diskin family archive"));
    }
    var body = el(doc, "div", isLead ? "fff-lead-body" : "fff-card-body");
    if (it.kicker) body.appendChild(el(doc, "p", "fff-kicker", it.kicker));
    if (it.verse) {
      var sp = el(doc, "p", "fff-scripture", it.verse.verse + " ");
      sp.appendChild(el(doc, "cite", null, it.verse.cite));
      body.appendChild(sp);
    }
    var h3 = doc.createElement("h3"), ha = link(doc, it.href); ha.textContent = it.hed; h3.appendChild(ha); body.appendChild(h3);
    if (it.dek) body.appendChild(el(doc, "p", "fff-deck", it.dek));
    // The lead already shows its credit directly under the photo.
    if (art && art.credit && !(isLead && art.credit === "Photo: Diskin family archive")) body.appendChild(el(doc, "p", "fff-credit", art.credit));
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
    var banner = doc.querySelectorAll(".fff-banner .fff-cite"), reserved = [];
    for (var b = 0; b < banner.length; b++) reserved.push(text(banner[b].textContent));
    assignVerses([data.lead].concat(data.more), reserved);
    var vowsLead = slugOf(data.lead.href) === PIN;
    // Build everything first, then swap.
    var newLead = story(doc, data.lead, artFor(data.lead), true);
    var frag = doc.createDocumentFragment();
    data.more.forEach(function (it) { var li = doc.createElement("li"); li.appendChild(story(doc, it, artFor(it), false)); frag.appendChild(li); });
    var prayer = doc.getElementById("fff-prayer");
    if (!prayer && vowsLead) {
      prayer = el(doc, "aside", "fff-prayer"); prayer.id = "fff-prayer";
      prayer.appendChild(el(doc, "p", "fff-kicker", "A prayer"));
      prayer.appendChild(el(doc, "p", "fff-prayer-text", ""));
    }
    lead.parentNode.replaceChild(newLead, lead);
    if (prayer) {
      if (!prayer.parentNode) newLead.parentNode.insertBefore(prayer, newLead.nextSibling);
      var pt = prayer.querySelector(".fff-prayer-text");
      if (pt) pt.textContent = vowsLead ? VOWS_PRAYER : "";
      if (vowsLead) prayer.removeAttribute("hidden"); else prayer.setAttribute("hidden", "");
    }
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
    longDate: longDate, acceptable: acceptable, exactKjv: exactKjv, pairing: pairing, assignVerses: assignVerses, fromSourceHtml: fromSourceHtml, apply: apply, boot: boot
  };
  if (root.document && !root.FFF_LATEST_NO_BOOT) {
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})(window);
