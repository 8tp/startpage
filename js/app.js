(() => {
  "use strict";

  const CONFIG = window.STARTPAGE_CONFIG;
  const $ = (id) => document.getElementById(id);
  const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const minus = (value) => String(value).replace("-", "−");

  /* ---- Clock & date ---- */

  function renderClock() {
    const now = new Date();
    let hours = now.getHours();
    let meridiem = "";
    if (CONFIG.clock.hour12) {
      meridiem = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12;
    }
    $("time").textContent = `${hours}:${String(now.getMinutes()).padStart(2, "0")}`;
    $("meridiem").textContent = meridiem;
    $("date").textContent = capitalize(
      now.toLocaleDateString("ru-RU", {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    );
  }

  renderClock();
  setInterval(renderClock, 1000);

  /* ---- Weather (Open-Meteo, no API key) ---- */

  const WEATHER_CODES = {
    0: "ясно", 1: "почти ясно", 2: "переменная облачность", 3: "облачно",
    45: "туман", 48: "изморозь",
    51: "слабая морось", 53: "морось", 55: "сильная морось",
    56: "ледяная морось", 57: "ледяная морось",
    61: "небольшой дождь", 63: "дождь", 65: "сильный дождь",
    66: "ледяной дождь", 67: "ледяной дождь",
    71: "небольшой снег", 73: "снег", 75: "сильный снег", 77: "снежная крупа",
    80: "небольшой ливень", 81: "ливень", 82: "сильный ливень",
    85: "снежный ливень", 86: "снежный ливень",
    95: "гроза", 96: "гроза с градом", 99: "гроза с градом",
  };

  function renderWeather(current) {
    const condition = WEATHER_CODES[current.weather_code] || "";
    const cfg = CONFIG.weather || {};
    const place = cfg.name ? cfg.name + " " : "";
    const unit = cfg.unit === "fahrenheit" ? "°F" : "°C";
    const temperature = `${minus(Math.round(current.temperature_2m))} ${unit}`;
    const el = $("weather-text");
    el.textContent = `${place}${temperature}${condition ? ", " + condition : ""}`;
    el.href =
      cfg.url ||
      `https://yandex.ru/pogoda/?lat=${cfg.latitude ?? ""}&lon=${cfg.longitude ?? ""}`;
    $("weather").hidden = false;
    $("weather").classList.add("is-visible");
  }

  async function initWeather() {
    const cfg = CONFIG.weather;
    if (!cfg) return;
    const KEY = "startpage-weather";

    let cached = null;
    try {
      cached = JSON.parse(localStorage.getItem(KEY));
    } catch {}
    if (cached?.current) renderWeather(cached.current);
    const fresh =
      cached && Date.now() - cached.at < (cfg.cacheMinutes || 15) * 60 * 1000;
    if (fresh) return;

    try {
      const url =
        "https://api.open-meteo.com/v1/forecast" +
        `?latitude=${cfg.latitude}&longitude=${cfg.longitude}` +
        "&current=temperature_2m,weather_code" +
        `&temperature_unit=${cfg.unit || "fahrenheit"}&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (!data.current) return;
      renderWeather(data.current);
      localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), current: data.current }));
    } catch {}
  }

  initWeather();

  /* ---- Search & bangs ---- */

  const input = $("q");
  const hint = $("bang-hint");
  input.placeholder = CONFIG.search.placeholder || `Search ${CONFIG.search.name}`;

  function parseBang(raw) {
    const tokens = raw.trim().split(/\s+/).filter(Boolean);
    const i = tokens.findIndex(
      (t) => t.length > 1 && t.startsWith("!") && CONFIG.bangs[t.slice(1).toLowerCase()]
    );
    if (i === -1) return null;
    const bang = CONFIG.bangs[tokens[i].slice(1).toLowerCase()];
    return { bang, query: tokens.filter((_, j) => j !== i).join(" ") };
  }

  function destination(raw) {
    const parsed = parseBang(raw);
    if (parsed) {
      const { bang, query } = parsed;
      if (query && bang.search) return bang.search.replace("{q}", encodeURIComponent(query));
      return bang.home || bang.search.replace("{q}", "");
    }
    if (!raw.trim()) return null;
    return CONFIG.search.url.replace("{q}", encodeURIComponent(raw.trim()));
  }

  $("search").addEventListener("submit", (e) => {
    e.preventDefault();
    const dest = destination(input.value);
    if (dest) window.location.href = dest;
  });

  input.addEventListener("input", () => {
    const parsed = parseBang(input.value);
    hint.classList.toggle("is-visible", !!parsed);
    if (parsed) hint.textContent = `→ ${parsed.bang.name}`;
  });

  // Клавиатура: «/» — в поиск, 1–9 — открыть ссылку, Esc — очистить.
  // Поле при новой вкладке уже в фокусе, поэтому «/» надо гасить явно,
  // иначе он печатается в запрос. Ловим и по коду клавиши — на случай раскладки.
  const hotkeyDigits = CONFIG.hotkeys?.digits !== false;

  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = /^(input|textarea|select)$/i.test(document.activeElement?.tagName || "");
    const emptySearch = document.activeElement === input && input.value === "";
    if ((e.key === "/" || e.code === "Slash") && (!typing || emptySearch)) {
      e.preventDefault();
      input.focus();
      input.select();
      return;
    }
    if (e.key === "Escape") {
      input.value = "";
      hint.classList.remove("is-visible");
      input.blur();
      return;
    }
    if (hotkeyDigits && !typing && /^[1-9]$/.test(e.key)) {
      const link = document.querySelectorAll(".group__list a")[Number(e.key) - 1];
      if (link) {
        e.preventDefault();
        window.location.href = link.href;
      }
      return;
    }
    if (e.key.length === 1 && !typing) input.focus();
  });

  /* ---- Link groups ---- */

  const SVG_NS = "http://www.w3.org/2000/svg";

  function iconSvg(key) {
    const d = (window.STARTPAGE_ICONS || {})[key];
    if (!d) return null;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "link-icon");
    svg.setAttribute("data-icon", key);
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "currentColor");
    path.setAttribute("fill-rule", "evenodd");
    svg.appendChild(path);
    return svg;
  }

  // Mono glyph at rest; full-color logo crossfades in on hover. Links with a
  // color logo but no mono glyph show the logo grayscaled at rest instead.
  function iconStack(key) {
    const mono = iconSvg(key);
    const hasColor = (window.STARTPAGE_COLOR_LOGOS || []).includes(key);
    if (!mono && !hasColor) return null;
    const stack = document.createElement("span");
    stack.className = "icon-stack";
    stack.setAttribute("aria-hidden", "true");
    if (mono) stack.appendChild(mono);
    if (hasColor) {
      const img = document.createElement("img");
      img.className = mono ? "link-logo" : "link-logo link-logo--solo";
      img.src = `assets/logos/${key}.svg`;
      img.alt = "";
      img.draggable = false;
      stack.appendChild(img);
      stack.dataset.hasLogo = "";
    }
    return stack;
  }

  const groupsEl = $("groups");
  for (const group of CONFIG.groups) {
    const section = document.createElement("section");
    section.className = "group";

    const title = document.createElement("h2");
    title.className = "group__title";
    title.textContent = group.title;
    section.appendChild(title);

    const list = document.createElement("ul");
    list.className = "group__list";
    for (const link of group.links) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = link.url;
      const icon = link.icon && iconStack(link.icon);
      if (icon) a.appendChild(icon);
      const label = document.createElement("span");
      label.textContent = link.name;
      a.appendChild(label);
      li.appendChild(a);
      list.appendChild(li);
    }
    section.appendChild(list);
    groupsEl.appendChild(section);
  }

  $("foot-note").textContent =
    "!bang в запросе · enter — искать · / — в поиск · 1–9 — ссылка";

  /* ---- Staggered entrance ---- */

  const enterEls = [
    document.querySelector(".masthead"),
    document.querySelector(".search"),
    ...groupsEl.children,
    document.querySelector(".foot"),
  ];
  enterEls.forEach((el, i) => {
    el.classList.add("enter");
    el.style.setProperty("--enter-i", i);
  });

  /* ---- Shader backdrop ---- */

  let shaderMount = null;

  // Скорость «шевеления» фона. По умолчанию 0 при системном «уменьшении
  // движения»; CONFIG.backdrop.motion = "always" включает движение всем,
  // а ?speed=0.4 в адресе — быстрый предпросмотр без правки конфига.
  function backdropSpeed() {
    const cfg = CONFIG.backdrop || {};
    const base = Number(cfg.speed ?? 0.12);
    const params = new URLSearchParams(window.location.search);
    const override = params.get("speed");
    const motion = params.get("motion") || cfg.motion || "auto";
    if (motion === "off") return 0;
    if (override !== null) return Math.max(0, Number(override) || 0);
    if (motion === "always") return base;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return reduce ? 0 : base;
  }

  function backdropShaderName() {
    const cfg = CONFIG.backdrop || {};
    return cfg.shader || "neuro";
  }

  function currentShaderDef(P) {
    const B = window.STARTPAGE_BACKDROP;
    const dark = document.documentElement.dataset.theme === "dark";
    return B.shaderDef(P, backdropShaderName(), dark);
  }

  function mountShader() {
    const P = window.PaperShaders;
    const el = $("backdrop");
    if (!P) {
      el.classList.add("backdrop--fallback");
      return;
    }
    try {
      const speed = backdropSpeed();
      const def = currentShaderDef(P);
      if (!def) {
        el.classList.add("backdrop--fallback");
        return;
      }
      // Фон не требует 60fps: ограничиваем цикл анимации до ~15fps.
      const nativeRaf = window.requestAnimationFrame.bind(window);
      let lastFrame = 0;
      const frameInterval = 1000 / 15;
      window.requestAnimationFrame = (cb) =>
        nativeRaf((t) => {
          if (t - lastFrame < frameInterval) {
            window.requestAnimationFrame(cb);
            return;
          }
          lastFrame = t;
          cb(t);
        });

      shaderMount = new P.ShaderMount(el, def.fragment, def.uniforms, undefined, speed);
      el.paperShaderMount = shaderMount;
      // Фон — мягкая подложка: ограничиваем число пикселей (экономит GPU на retina)
      // и ставим анимацию на паузу, когда вкладка скрыта.
      if (typeof shaderMount.setMaxPixelCount === "function") {
        shaderMount.setMaxPixelCount(600_000);
      }
      const syncShaderSpeed = () => {
        if (!shaderMount) return;
        const paused = document.hidden || !document.hasFocus();
        shaderMount.setSpeed(paused ? 0 : backdropSpeed());
      };
      document.addEventListener("visibilitychange", syncShaderSpeed);
      window.addEventListener("blur", syncShaderSpeed);
      window.addEventListener("focus", syncShaderSpeed);
    } catch {
      el.classList.add("backdrop--fallback");
    }
  }

  mountShader();

  /* ---- Theme ---- */

  // Три состояния: auto (следуем за системой), light, dark. Клик по кнопке
  // перебирает их по кругу, поэтому «как в системе» всегда можно вернуть.
  const THEME_MODES = ["auto", "light", "dark"];
  const THEME_LABELS = {
    auto: "Тема: как в системе (клик — светлая)",
    light: "Тема: светлая (клик — тёмная)",
    dark: "Тема: тёмная (клик — как в системе)",
  };
  const systemTheme = () =>
    window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const themeMode = () => {
    const mode = document.documentElement.dataset.themeMode;
    return THEME_MODES.includes(mode) ? mode : "auto";
  };

  function applyTheme(mode) {
    const theme = mode === "auto" ? systemTheme() : mode;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themeMode = mode;
    const toggle = $("theme-toggle");
    toggle.title = THEME_LABELS[mode];
    toggle.setAttribute("aria-label", THEME_LABELS[mode]);
    document
      .querySelector('meta[name="theme-color"]')
      .setAttribute("content", theme === "dark" ? "#101411" : "#f6f6f3");
    if (shaderMount && window.PaperShaders) {
      const def = currentShaderDef(window.PaperShaders);
      if (def) shaderMount.setUniforms(def.uniforms);
    }
  }

  applyTheme(themeMode());

  $("theme-toggle").addEventListener("click", () => {
    const next =
      THEME_MODES[(THEME_MODES.indexOf(themeMode()) + 1) % THEME_MODES.length];
    localStorage.setItem("startpage-theme", next);
    applyTheme(next);
  });

  // Живая смена системной темы — только пока выбрано «как в системе».
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      if (themeMode() !== "auto") return;
      applyTheme("auto");
    });

  /* ---- Конфиг, пересохранённый в другой вкладке ---- */

  // config.html после «Сохранить» ставит метку; увидев новую при возврате
  // на вкладку, страница перечитывает js/config.js сама — без ⌘R.
  const savedAtKey = "startpage-config-saved-at";
  const savedAtLoaded = localStorage.getItem(savedAtKey);
  const reloadIfConfigChanged = () => {
    if (document.hidden) return;
    if (localStorage.getItem(savedAtKey) !== savedAtLoaded) window.location.reload();
  };
  window.addEventListener("focus", reloadIfConfigChanged);
  document.addEventListener("visibilitychange", reloadIfConfigChanged);
})();
