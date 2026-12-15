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
    const name = state.backdrop?.shader || "neuro";
    const def = window.STARTPAGE_BACKDROP.shaderDef(P, name, dark);
    if (def) {
      new P.ShaderMount(
        $("backdrop"),
        def.fragment,
        def.uniforms,
        undefined,
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.12
      );
    } else {
      $("backdrop").classList.add("backdrop--fallback");
    }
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

  function moveButton(direction, onClick) {
    const btn = el("button", "cfg-move", {
      type: "button",
      "data-move": direction < 0 ? "up" : "down",
      "aria-label": direction < 0 ? "Move up" : "Move down",
      title: direction < 0 ? "Выше" : "Ниже",
    });
    btn.textContent = direction < 0 ? "↑" : "↓";
    btn.addEventListener("click", onClick);
    return btn;
  }

  // На краях списка стрелку гасим: переставлять некуда.
  function syncMoves(rows) {
    rows.forEach((row, index) => {
      const up = row.querySelector('[data-move="up"]');
      const down = row.querySelector('[data-move="down"]');
      if (up) up.disabled = index === 0;
      if (down) down.disabled = index === rows.length - 1;
    });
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
  $("cfg-weather-name").value = state.weather?.name || "";
  $("cfg-weather-url").value = state.weather?.url || "";
  $("cfg-lat").value = state.weather?.latitude ?? weatherDefaults.latitude;
  $("cfg-lon").value = state.weather?.longitude ?? weatherDefaults.longitude;
  $("cfg-unit").value = state.weather?.unit ?? weatherDefaults.unit;

  function syncWeather() {
    const on = $("cfg-weather-on").checked;
    $("cfg-weather-fields").querySelectorAll(".cfg-fields__row").forEach((r) => r.toggleAttribute("data-off", !on));
    if (!on) {
      state.weather = null;
      return;
    }
    const name = $("cfg-weather-name").value.trim();
    const url = $("cfg-weather-url").value.trim();
    state.weather = {
      ...(name ? { name } : {}),
      ...(url ? { url } : {}),
      latitude: parseFloat($("cfg-lat").value) || 0,
      longitude: parseFloat($("cfg-lon").value) || 0,
      unit: $("cfg-unit").value,
      cacheMinutes: state.weather?.cacheMinutes ?? 15,
    };
  }
  ["cfg-weather-on", "cfg-weather-name", "cfg-weather-url", "cfg-lat", "cfg-lon", "cfg-unit"].forEach((id) =>
    $(id).addEventListener("change", syncWeather)
  );
  $("cfg-weather-fields").querySelectorAll(".cfg-fields__row").forEach((r) => r.toggleAttribute("data-off", !state.weather));

  /* ---- Backdrop ---- */

  state.backdrop = state.backdrop || {};
  $("cfg-backdrop-shader").value = state.backdrop.shader || "neuro";
  $("cfg-backdrop-shader").addEventListener("change", (e) => {
    state.backdrop = state.backdrop || {};
    state.backdrop.shader = e.target.value;
  });

  /* ---- Groups ---- */

  function renderLink(group, link, animate) {
    const row = el("div", "cfg-row");

    // Порядок ссылок на странице = порядок в group.links, поэтому стрелки
    // двигают и массив, и строку в списке.
    const moveBy = (delta) => {
      const index = group.links.indexOf(link);
      const target = index + delta;
      if (target < 0 || target >= group.links.length) return;
      group.links.splice(index, 1);
      group.links.splice(target, 0, link);
      const list = row.parentNode;
      const reference =
        delta < 0 ? list.children[target] : list.children[target].nextElementSibling;
      list.insertBefore(row, reference);
      syncMoves([...list.children]);
    };

    row.appendChild(iconPreview(link.icon));
    row.appendChild(moveButton(-1, () => moveBy(-1)));
    row.appendChild(moveButton(1, () => moveBy(1)));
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
        syncMoves([...row.parentNode.children]);
      })
    );
    if (animate) rowEnter(row);
    return row;
  }

  function renderGroup(group, animate) {
    const card = el("section", "cfg-group");
    const head = el("div", "cfg-group__head");

    const moveGroupBy = (delta) => {
      const index = state.groups.indexOf(group);
      const target = index + delta;
      if (target < 0 || target >= state.groups.length) return;
      state.groups.splice(index, 1);
      state.groups.splice(target, 0, group);
      const host = $("cfg-groups");
      const reference =
        delta < 0 ? host.children[target] : host.children[target].nextElementSibling;
      host.insertBefore(card, reference);
      syncMoves([...host.children]);
    };

    head.appendChild(textInput(group.title, "Group title", (v) => (group.title = v)));
    head.appendChild(moveButton(-1, () => moveGroupBy(-1)));
    head.appendChild(moveButton(1, () => moveGroupBy(1)));
    head.appendChild(
      removeButton(() => {
        state.groups.splice(state.groups.indexOf(group), 1);
        card.remove();
        syncMoves([...card.parentNode.children]);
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
      syncMoves([...list.children]);
      list.lastChild.querySelectorAll("input")[1]?.focus();
    });
    card.appendChild(add);
    if (animate) rowEnter(card);
    syncMoves([...list.children]);
    return card;
  }

  function renderGroups() {
    const host = $("cfg-groups");
    host.textContent = "";
    for (const group of state.groups) host.appendChild(renderGroup(group, false));
    syncMoves([...host.children]);
  }

  $("cfg-add-group").addEventListener("click", () => {
    const group = { title: "", links: [] };
    state.groups.push(group);
    $("cfg-groups").appendChild(renderGroup(group, true));
    syncMoves([...$("cfg-groups").children]);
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

  /* ---- Save straight to js/config.js ---- */

  let configHandle = null;

  // Файл, выбранный один раз, запоминаем в IndexedDB: браузер отдаёт его обратно
  // вместе с разрешением, и дальше «Сохранить» пишет без диалога.
  const handleDb = "startpage-config";

  const openDb = () =>
    new Promise((resolve, reject) => {
      const request = indexedDB.open(handleDb, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("handles");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

  async function rememberHandle(handle) {
    try {
      const db = await openDb();
      const tx = db.transaction("handles", "readwrite");
      tx.objectStore("handles").put(handle, "config");
      await new Promise((resolve) => (tx.oncomplete = resolve));
    } catch {
      /* не запомнился — просто спросим в следующий раз */
    }
  }

  async function forgetHandle() {
    configHandle = null;
    try {
      const db = await openDb();
      const tx = db.transaction("handles", "readwrite");
      tx.objectStore("handles").delete("config");
      await new Promise((resolve) => (tx.oncomplete = resolve));
    } catch {
      /* нечего забывать */
    }
  }

  async function recallHandle() {
    try {
      const db = await openDb();
      const tx = db.transaction("handles", "readonly");
      const request = tx.objectStore("handles").get("config");
      return await new Promise((resolve) => {
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  // Возвращает запомненный файл, если браузер всё ещё разрешает в него писать.
  async function reusableHandle() {
    if (configHandle) return configHandle;
    const remembered = await recallHandle();
    if (!remembered || typeof remembered.createWritable !== "function") return null;
    if (typeof remembered.queryPermission === "function") {
      const state = await remembered.queryPermission({ mode: "readwrite" });
      if (state === "granted") return (configHandle = remembered);
      if (state !== "prompt") return null;
      if (typeof remembered.requestPermission !== "function") return null;
      if ((await remembered.requestPermission({ mode: "readwrite" })) === "granted") {
        return (configHandle = remembered);
      }
      return null;
    }
    return (configHandle = remembered);
  }

  // Chromium умеет писать в выбранный файл; без этого API остаётся export.
  if (!("showSaveFilePicker" in window)) $("cfg-save").hidden = true;

  $("cfg-save").addEventListener("click", async () => {
    try {
      let handle = await reusableHandle();
      if (!handle) {
        handle = await window.showSaveFilePicker({
          id: "startpage-config",
          suggestedName: "config.js",
          types: [{ description: "config.js", accept: { "text/javascript": [".js"] } }],
        });
        configHandle = handle;
        await rememberHandle(handle);
      }
      const writable = await handle.createWritable();
      await writable.write(serialize());
      await writable.close();
      // Метка для старт-страницы: при возврате на её вкладку она перечитает конфиг.
      localStorage.setItem("startpage-config-saved-at", String(Date.now()));
      flash($("cfg-save"), "сохранено — ⌘R на вкладке");
    } catch (error) {
      if (error && error.name === "AbortError") return; // выбор файла отменили
      if (error && error.name === "NotFoundError") {
        await forgetHandle();
        flash($("cfg-save"), "файл пропал — жми ещё раз");
        return;
      }
      console.error(error);
      flash($("cfg-save"), "не вышло — жми export");
    }
  });

  $("cfg-download").addEventListener("click", () => {
    const blob = new Blob([serialize()], { type: "text/javascript" });
    const a = el("a", "", { href: URL.createObjectURL(blob), download: "config.js" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    flash($("cfg-download"), "→ js/config.js ✓");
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

    $("cfg-search-name").value = state.search?.name || "";
    $("cfg-search-url").value = state.search?.url || "";
    $("cfg-search-placeholder").value = state.search?.placeholder || "";

    $("cfg-hour12").checked = !!state.clock?.hour12;
    $("cfg-weather-on").checked = !!state.weather;
    $("cfg-weather-name").value = state.weather?.name || "";
    $("cfg-weather-url").value = state.weather?.url || "";
    $("cfg-lat").value = state.weather?.latitude ?? 40.7128;
    $("cfg-lon").value = state.weather?.longitude ?? -74.006;
    $("cfg-unit").value = state.weather?.unit ?? "fahrenheit";
    $("cfg-weather-fields").querySelectorAll(".cfg-fields__row").forEach((r) => r.toggleAttribute("data-off", !state.weather));

    state.backdrop = state.backdrop || {};
    $("cfg-backdrop-shader").value = state.backdrop.shader || "neuro";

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
