(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Deep-copy the active config (personal override if present, else example).
  let state = JSON.parse(JSON.stringify(window.STARTPAGE_CONFIG));

  /* ---- Shader backdrop (same treatment as the main page) ---- */

  try {
    const P = window.PaperShaders;
    const dark = document.documentElement.dataset.theme === "dark";
    new P.ShaderMount(
      $("backdrop"),
      P.ditheringFragmentShader,
      {
        u_colorBack: P.getShaderColorFromString("#00000000"),
        u_colorFront: P.getShaderColorFromString(dark ? "#e8eae566" : "#17181666"),
        u_shape: P.DitheringShapes.simplex,
        u_type: P.DitheringTypes["4x4"],
        u_pxSize: 2,
        u_fit: P.ShaderFitOptions.cover,
        u_scale: 1,
        u_rotation: 0,
        u_offsetX: 0,
        u_offsetY: 0,
        u_originX: 0.5,
        u_originY: 0.5,
        u_worldWidth: 0,
        u_worldHeight: 0,
      },
      undefined,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.12
    );
  } catch {
    $("backdrop").classList.add("backdrop--fallback");
  }

  /* ---- Tabs ---- */

  const tabs = [...document.querySelectorAll('.config-tabs [role="tab"]')];
  const marker = document.querySelector(".config-tabs__marker");

  function moveMarker(tab) {
    marker.style.width = `${tab.offsetWidth}px`;
    marker.style.transform = `translateX(${tab.offsetLeft}px)`;
  }

  function selectTab(tab) {
    for (const t of tabs) t.setAttribute("aria-selected", String(t === tab));
    moveMarker(tab);
    for (const panel of document.querySelectorAll(".config-panel")) {
      const active = panel.dataset.panel === tab.dataset.tab;
      panel.hidden = !active;
      panel.classList.toggle("config-panel--in", active);
    }
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => selectTab(tab)));
  window.addEventListener("resize", () =>
    moveMarker(tabs.find((t) => t.getAttribute("aria-selected") === "true"))
  );

  /* ---- Small helpers ---- */

  function el(tag, className, attrs = {}) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }

  function textInput(value, placeholder, onInput) {
    const input = el("input", "", { type: "text", spellcheck: "false", placeholder });
    input.value = value ?? "";
    input.addEventListener("input", () => onInput(input.value));
    return input;
  }

  function iconPreview(key) {
    const wrap = el("span", "cfg-icon-preview");
    wrap.setAttribute("aria-hidden", "true");
    const d = (window.STARTPAGE_ICONS || {})[key];
    if (d) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "currentColor");
      path.setAttribute("fill-rule", "evenodd");
      svg.appendChild(path);
      wrap.appendChild(svg);
    } else if ((window.STARTPAGE_COLOR_LOGOS || []).includes(key)) {
      const img = el("img", "", { src: `assets/logos/${key}.svg`, alt: "" });
      wrap.appendChild(img);
    } else {
      wrap.textContent = "·";
    }
    return wrap;
  }

  function removeButton(onClick) {
    const btn = el("button", "cfg-remove", { type: "button", "aria-label": "Remove" });
    btn.textContent = "×";
    btn.addEventListener("click", onClick);
    return btn;
  }

  function rowEnter(row) {
    row.classList.add("cfg-row-enter");
    row.addEventListener("animationend", () => row.classList.remove("cfg-row-enter"), { once: true });
  }

  /* ---- Search ---- */

  $("cfg-search-name").value = state.search.name || "";
  $("cfg-search-url").value = state.search.url || "";
  $("cfg-search-placeholder").value = state.search.placeholder || "";
  $("cfg-search-name").addEventListener("input", (e) => (state.search.name = e.target.value));
  $("cfg-search-url").addEventListener("input", (e) => (state.search.url = e.target.value));
  $("cfg-search-placeholder").addEventListener("input", (e) => (state.search.placeholder = e.target.value));

  /* ---- Widgets ---- */

  $("cfg-hour12").checked = !!state.clock?.hour12;
  $("cfg-hour12").addEventListener("change", (e) => {
    state.clock = state.clock || {};
    state.clock.hour12 = e.target.checked;
  });

  const weatherDefaults = { latitude: 40.7128, longitude: -74.006, unit: "fahrenheit" };
  $("cfg-weather-on").checked = !!state.weather;
  $("cfg-lat").value = state.weather?.latitude ?? weatherDefaults.latitude;
  $("cfg-lon").value = state.weather?.longitude ?? weatherDefaults.longitude;
  $("cfg-unit").value = state.weather?.unit ?? weatherDefaults.unit;

  function syncWeather() {
    const on = $("cfg-weather-on").checked;
    $("cfg-weather-fields").toggleAttribute("data-off", !on);
    if (!on) {
      state.weather = null;
      return;
    }
    state.weather = {
      latitude: parseFloat($("cfg-lat").value) || 0,
      longitude: parseFloat($("cfg-lon").value) || 0,
      unit: $("cfg-unit").value,
      cacheMinutes: state.weather?.cacheMinutes ?? 15,
    };
  }
  ["cfg-weather-on", "cfg-lat", "cfg-lon", "cfg-unit"].forEach((id) =>
    $(id).addEventListener("change", syncWeather)
  );
  $("cfg-weather-fields").toggleAttribute("data-off", !state.weather);

  /* ---- Groups ---- */

  function renderLink(group, link, animate) {
    const row = el("div", "cfg-row");
    row.appendChild(iconPreview(link.icon));
    row.appendChild(textInput(link.name, "Name", (v) => (link.name = v)));
    row.appendChild(textInput(link.url, "https://…", (v) => (link.url = v)));
    const iconField = textInput(link.icon, "icon", (v) => {
      link.icon = v.trim() || undefined;
      row.replaceChild(iconPreview(link.icon), row.querySelector(".cfg-icon-preview"));
    });
    iconField.classList.add("cfg-icon-key");
    row.appendChild(iconField);
    row.appendChild(
      removeButton(() => {
        group.links.splice(group.links.indexOf(link), 1);
        row.remove();
      })
    );
    if (animate) rowEnter(row);
    return row;
  }

  function renderGroup(group, animate) {
    const card = el("section", "cfg-group");
    const head = el("div", "cfg-group__head");
    head.appendChild(textInput(group.title, "Group title", (v) => (group.title = v)));
    head.appendChild(
      removeButton(() => {
        state.groups.splice(state.groups.indexOf(group), 1);
        card.remove();
      })
    );
    card.appendChild(head);

    const list = el("div", "cfg-group__links");
    for (const link of group.links) list.appendChild(renderLink(group, link, false));
    card.appendChild(list);

    const add = el("button", "cfg-quiet-add", { type: "button" });
    add.textContent = "+ link";
    add.addEventListener("click", () => {
      const link = { name: "", url: "", icon: undefined };
      group.links.push(link);
      list.appendChild(renderLink(group, link, true));
      list.lastChild.querySelector("input").focus();
    });
    card.appendChild(add);
    if (animate) rowEnter(card);
    return card;
  }

  function renderGroups() {
    const host = $("cfg-groups");
    host.textContent = "";
    for (const group of state.groups) host.appendChild(renderGroup(group, false));
  }

  $("cfg-add-group").addEventListener("click", () => {
    const group = { title: "", links: [] };
    state.groups.push(group);
    $("cfg-groups").appendChild(renderGroup(group, true));
    $("cfg-groups").lastChild.querySelector("input").focus();
  });

  /* ---- Bangs ---- */

  function renderBang(key, animate) {
    const row = el("div", "cfg-row--bang");
    const bang = state.bangs[key];
    const keyField = textInput(key, "yt", (v) => {
      const next = v.replace(/^!/, "").trim();
      if (!next || next === key) return;
      delete state.bangs[key];
      state.bangs[next] = bang;
      key = next;
    });
    keyField.classList.add("cfg-bang-key");
    row.appendChild(keyField);
    row.appendChild(textInput(bang.name, "Site", (v) => (bang.name = v)));
    row.appendChild(textInput(bang.search, "https://…{q}", (v) => (bang.search = v || undefined)));
    row.appendChild(textInput(bang.home, "https://…", (v) => (bang.home = v || undefined)));
    row.appendChild(
      removeButton(() => {
        delete state.bangs[key];
        row.remove();
      })
    );
    if (animate) rowEnter(row);
    return row;
  }

  function renderBangs() {
    const host = $("cfg-bangs");
    host.textContent = "";
    for (const key of Object.keys(state.bangs)) host.appendChild(renderBang(key, false));
  }

  $("cfg-add-bang").addEventListener("click", () => {
    let key = "";
    let i = 1;
    while (state.bangs[(key = `new${i}`)]) i++;
    state.bangs[key] = { name: "", search: "", home: "" };
    $("cfg-bangs").appendChild(renderBang(key, true));
    $("cfg-bangs").lastChild.querySelector("input").select();
  });

  /* ---- Export ---- */

  function serialize() {
    syncWeather();
    const clean = JSON.parse(JSON.stringify(state));
    clean.groups = clean.groups.filter((g) => g.title || g.links.length);
    for (const g of clean.groups) g.links = g.links.filter((l) => l.name || l.url);
    return (
      "// Generated by config.html — save as js/config.js (overrides config.example.js).\n" +
      "window.STARTPAGE_CONFIG = " +
      JSON.stringify(clean, null, 2) +
      ";\n"
    );
  }

  function flash(btn, label) {
    const prev = btn.textContent;
    btn.textContent = label;
    btn.disabled = true;
    setTimeout(() => {
      btn.textContent = prev;
      btn.disabled = false;
    }, 1400);
  }

  $("cfg-download").addEventListener("click", () => {
    const blob = new Blob([serialize()], { type: "text/javascript" });
    const a = el("a", "", { href: URL.createObjectURL(blob), download: "config.js" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    flash($("cfg-download"), "Saved ✓");
  });

  $("cfg-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(serialize());
      flash($("cfg-copy"), "copied ✓");
    } catch {
      flash($("cfg-copy"), "blocked");
    }
  });

  $("cfg-reset").addEventListener("click", () => {
    state = JSON.parse(JSON.stringify(window.STARTPAGE_CONFIG));
    renderGroups();
    renderBangs();
    flash($("cfg-reset"), "reset ✓");
  });

  renderGroups();
  renderBangs();

  /* ---- Entrance ---- */

  moveMarker(tabs[0]);
  document
    .querySelectorAll(".config-head, .config-tabs, .config-panel:not([hidden]), .config-dock")
    .forEach((elm, i) => {
      elm.classList.add("enter");
      elm.style.setProperty("--enter-i", i);
    });
})();
