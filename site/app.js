/* Offensive Dictionary.
 *
 *   /            every term, grouped, with search and filters
 *   /#idor       same, scrolled to IDOR and highlighted   <- slides link here
 *   /?embed#idor just that term, compact                  <- the lab's DICT tab
 *
 * Everything comes from terms.json, which build.py compiles from terms/*.yaml.
 */
(function () {
  "use strict";

  var params = new URLSearchParams(location.search);
  var EMBED = params.has("embed");
  if (EMBED) document.body.classList.add("embed");

  var $ = function (id) { return document.getElementById(id); };
  var list = $("list"), q = $("q"), back = $("back");
  var DATA = null, BY_ID = {};
  var state = { cls: "all", text: "" };

  /* --------------------------------------------------------- rendering */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* How a term reads in the middle of a sentence: "a [[header]]" -> "a header",
     but GET, JSON, Intruder and Content-Type keep their capitals. */
  function inline(t) {
    var s = t.term;
    if (t.group === "Burp Suite") return s;
    if (/^.[A-Z]/.test(s)) return s;                 // HTTP, GET, IDOR
    if (/[\s\-\/][A-Z][a-z]/.test(s)) return s;      // Content-Type
    return s.charAt(0).toLowerCase() + s.slice(1);
  }

  function rich(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, function (_, id, label) {
        var t = BY_ID[id];
        if (!t) return label || id;
        return '<a href="#' + esc(id) + '">' + (label || esc(inline(t))) + "</a>";
      });
  }

  function card(t) {
    var seen = [];
    t.seen.forEach(function (s) {
      s.steps.forEach(function (step) {
        seen.push('<span class="seen" title="Used in this step">' +
                  esc(s.class.toUpperCase()) + " &middot; " + esc(step) + "</span>");
      });
    });
    return (
      '<article class="card" id="' + esc(t.id) + '">' +
        '<div class="card-top">' +
          '<h3><a href="#' + esc(t.id) + '">' + esc(t.term) + "</a></h3>" +
          '<span class="tag">' + esc(t.class) + "</span>" +
        "</div>" +
        (t.aka ? '<div class="aka">' + esc(t.aka) + "</div>" : "") +
        '<p class="means">' + rich(t.means) + "</p>" +
        (t.burp ? '<div class="burp"><span class="label">In Burp it looks like</span><pre>' +
                  esc(t.burp) + "</pre></div>" : "") +
        '<div class="why"><span class="label">Why attackers care</span><p>' + rich(t.why) + "</p></div>" +
        '<div class="card-foot">' + seen.join("") +
          '<button class="copy" type="button" data-id="' + esc(t.id) + '">copy link</button>' +
        "</div>" +
      "</article>"
    );
  }

  function matches(t) {
    if (state.cls !== "all" && t.class !== state.cls) return false;
    if (!state.text) return true;
    var hay = (t.id + " " + t.term + " " + t.aka + " " + t.means + " " + t.why).toLowerCase();
    return state.text.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function render() {
    var focus = EMBED && currentId();
    back.hidden = !focus;

    if (focus) {
      list.innerHTML = '<div class="grid">' + card(BY_ID[focus]) + "</div>";
      return;
    }

    var shown = DATA.terms.filter(matches);
    if (!shown.length) {
      list.innerHTML = '<p class="empty">Nothing for &ldquo;' + esc(state.text) +
        "&rdquo; yet. Ask in class &mdash; it may be in the next edition.</p>";
      return;
    }

    /* Searching flattens the list so the best words aren't buried in a group. */
    var html = "";
    DATA.groups.forEach(function (g) {
      var inGroup = shown.filter(function (t) { return t.group === g; });
      if (!inGroup.length) return;
      html += '<section aria-label="' + esc(g) + '">' +
        '<div class="group-head" id="group-' + slug(g) + '"><h2>' + esc(g) + "</h2>" +
        '<span class="pixel">' + inGroup.length + "</span></div>" +
        '<div class="grid">' + inGroup.map(card).join("") + "</div></section>";
    });
    list.innerHTML = html;
  }

  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-"); }

  function chips() {
    var cls = ["all"].concat(DATA.classes);
    $("classes").innerHTML = cls.map(function (c) {
      return '<button class="chip" type="button" data-cls="' + esc(c) + '" aria-pressed="' +
        (state.cls === c) + '">' + (c === "all" ? "Every class" : esc(c)) + "</button>";
    }).join("");
    $("groups").innerHTML = DATA.groups.map(function (g) {
      return '<button class="chip" type="button" data-group="' + slug(g) + '">' + esc(g) + "</button>";
    }).join("");
  }

  /* ------------------------------------------------------------ links */

  function currentId() {
    var id = decodeURIComponent(location.hash.slice(1));
    return BY_ID[id] ? id : "";
  }

  /* A link to a term clears whatever filter would hide it, then lands on it. */
  function goToHash() {
    var id = currentId();
    if (id && !EMBED && !matches(BY_ID[id])) {
      state.text = ""; q.value = ""; state.cls = "all"; chips();
    }
    render();
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: EMBED ? "start" : "center" });
    el.classList.add("hit");
    setTimeout(function () { el.classList.remove("hit"); }, 2400);
  }

  /* ----------------------------------------------------------- events */

  q.addEventListener("input", function () {
    state.text = q.value.trim().toLowerCase();
    if (EMBED && location.hash) history.replaceState(null, "", location.pathname + location.search);
    render();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== q) { e.preventDefault(); q.focus(); }
    if (e.key === "Escape" && document.activeElement === q) { q.value = ""; q.dispatchEvent(new Event("input")); }
  });

  document.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.cls) { state.cls = b.dataset.cls; chips(); render(); }
    if (b.dataset.group) {
      var g = document.getElementById("group-" + b.dataset.group);
      if (g) g.scrollIntoView({ block: "start" });
    }
    if (b.classList.contains("copy")) {
      var url = location.origin + location.pathname + "#" + b.dataset.id;
      var done = function () { b.textContent = "copied"; setTimeout(function () { b.textContent = "copy link"; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt("Copy this link:", url); });
      else prompt("Copy this link:", url);
    }
  });

  back.addEventListener("click", function (e) {
    e.preventDefault();
    history.pushState(null, "", location.pathname + location.search);
    render();
    window.scrollTo(0, 0);
  });

  window.addEventListener("hashchange", goToHash);

  /* ------------------------------------------------------------- boot */

  fetch("terms.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      DATA = data;
      data.terms.forEach(function (t) { BY_ID[t.id] = t; });
      $("count").textContent = data.terms.length + " terms · " + data.classes.length +
        (data.classes.length === 1 ? " class" : " classes");
      q.placeholder = "Search " + data.terms.length + " words…  ( press / )";
      chips();
      goToHash();
    })
    .catch(function () {
      list.innerHTML = '<p class="empty">Couldn’t load the dictionary. Refresh the page.</p>';
    });
})();
