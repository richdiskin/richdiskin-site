/* Faith Family Freedom story pages: reading comforts, share / copy link, tap-to-zoom photos.
   Everything degrades gracefully: with JavaScript off the story reads exactly as published. */
(function () {
  "use strict";
  var body = document.body;
  if (!body || !body.classList.contains("fff-article-page")) return;
  var story = document.querySelector("article.fff-story");
  if (!story) return;

  var SIZE_KEY = "rd-fff-text-size";
  var THEME_KEY = "rd-fff-reading-mode";
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ----- Text size ----- */
  var steps = [-1, 0, 1, 2, 3];
  var size = parseInt(load(SIZE_KEY) || "0", 10);
  if (steps.indexOf(size) === -1) size = 0;
  var smaller = document.querySelector("[data-read-smaller]");
  var larger = document.querySelector("[data-read-larger]");
  function applySize() {
    if (size === 0) body.removeAttribute("data-read-size");
    else body.setAttribute("data-read-size", String(size));
    if (smaller) smaller.disabled = size === steps[0];
    if (larger) larger.disabled = size === steps[steps.length - 1];
  }
  if (smaller) smaller.addEventListener("click", function () {
    var i = steps.indexOf(size);
    if (i > 0) { size = steps[i - 1]; store(SIZE_KEY, size === 0 ? null : String(size)); applySize(); }
  });
  if (larger) larger.addEventListener("click", function () {
    var i = steps.indexOf(size);
    if (i < steps.length - 1) { size = steps[i + 1]; store(SIZE_KEY, String(size)); applySize(); }
  });
  applySize();

  /* ----- Light / dark reading mode (default: approved deep navy) ----- */
  var modeBtn = document.querySelector("[data-read-mode]");
  function applyTheme(light) {
    body.classList.toggle("fff-read-light", light);
    if (modeBtn) {
      modeBtn.setAttribute("aria-pressed", light ? "true" : "false");
      modeBtn.textContent = light ? "Dark mode" : "Light mode";
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#f7f1e3" : "#141b2e");
  }
  applyTheme(load(THEME_KEY) === "light");
  if (modeBtn) modeBtn.addEventListener("click", function () {
    var light = !body.classList.contains("fff-read-light");
    store(THEME_KEY, light ? "light" : null);
    applyTheme(light);
  });

  /* ----- Scroll progress bar ----- */
  var bar = document.createElement("div");
  bar.className = "fff-progress";
  bar.setAttribute("aria-hidden", "true");
  var fill = document.createElement("span");
  bar.appendChild(fill);
  body.appendChild(bar);

  /* ----- Back to top pill ----- */
  var top = document.createElement("button");
  top.type = "button";
  top.className = "fff-top";
  top.innerHTML = '<span aria-hidden="true">\u2191</span> Back to top';
  body.appendChild(top);
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  top.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    var skip = document.querySelector(".fff-skip");
    if (skip) skip.focus({ preventScroll: true });
  });

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var y = window.scrollY || doc.scrollTop || 0;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      fill.style.transform = "scaleX(" + p.toFixed(4) + ")";
      top.classList.toggle("is-visible", y > Math.max(600, window.innerHeight * 0.9));
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ----- Share / Copy link ----- */
  var status = document.querySelector(".fff-share-status");
  var canonical = document.querySelector('link[rel="canonical"]');
  var url = canonical ? canonical.href : location.href;
  var titleEl = story.querySelector("h1");
  var title = titleEl ? titleEl.textContent.trim() : document.title;
  function say(msg) { if (status) status.textContent = msg; }
  var shareBtn = document.querySelector("[data-share]");
  if (shareBtn) {
    if (navigator.share) {
      shareBtn.hidden = false;
      shareBtn.addEventListener("click", function () {
        navigator.share({ title: title, url: url }).catch(function () {});
      });
    } else {
      shareBtn.hidden = true;
    }
  }
  var copyBtn = document.querySelector("[data-copy-link]");
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }
  if (copyBtn) {
    copyBtn.hidden = false;
    var label = copyBtn.textContent;
    var timer = null;
    copyBtn.addEventListener("click", function () {
      function done(ok) {
        if (ok) {
          copyBtn.textContent = "Copied";
          say("Link copied.");
          clearTimeout(timer);
          timer = setTimeout(function () { copyBtn.textContent = label; say(""); }, 2200);
        } else {
          say("Copy this link: " + url);
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(fallbackCopy(url)); });
      } else {
        done(fallbackCopy(url));
      }
    });
  }

  /* ----- Tap-to-zoom photos (PhotoSwipe, self-hosted) ----- */
  var zooms = document.querySelectorAll("a.fff-zoom");
  if (zooms.length && window.PhotoSwipeLightbox && window.PhotoSwipe) {
    Array.prototype.forEach.call(zooms, function (a) {
      var img = a.querySelector("img");
      if (img && img.naturalWidth && !a.getAttribute("data-pswp-width")) {
        a.setAttribute("data-pswp-width", String(img.naturalWidth));
        a.setAttribute("data-pswp-height", String(img.naturalHeight));
      }
    });
    var lb = new window.PhotoSwipeLightbox({
      gallery: story,
      children: "a.fff-zoom",
      pswpModule: window.PhotoSwipe,
      bgOpacity: 0.94,
      showHideAnimationType: reduce ? "none" : "zoom"
    });
    lb.on("uiRegister", function () {
      lb.pswp.ui.registerElement({
        name: "caption",
        order: 9,
        isButton: false,
        appendTo: "root",
        onInit: function (el, pswp) {
          el.style.cssText = "position:absolute;left:0;right:0;bottom:0;padding:10px 16px;color:#f4efe4;font-size:15px;text-align:center;background:linear-gradient(transparent,rgba(0,0,0,.6))";
          pswp.on("change", function () {
            var a = pswp.currSlide && pswp.currSlide.data.element;
            var fig = a && a.closest("figure");
            var cap = fig && fig.querySelector("figcaption");
            el.textContent = cap ? cap.textContent : (a && a.querySelector("img") ? a.querySelector("img").alt : "");
          });
        }
      });
    });
    lb.init();
  }
})();
