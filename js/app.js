(() => {
  "use strict";

  const CONFIG = window.STARTPAGE_CONFIG;
  const $ = (id) => document.getElementById(id);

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
    $("date").textContent = now.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  }

  renderClock();
  setInterval(renderClock, 1000);

  /* ---- Weather (Open-Meteo, no API key) ---- */

  const WEATHER_CODES = {
    0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Rime fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    56: "Freezing drizzle", 57: "Freezing drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain",
    66: "Freezing rain", 67: "Freezing rain",
    71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Light showers", 81: "Showers", 82: "Heavy showers",
    85: "Snow showers", 86: "Snow showers",
    95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm",
  };

  function renderWeather(current) {
    const condition = WEATHER_CODES[current.weather_code] || "";
    $("weather-text").textContent =
      `${Math.round(current.temperature_2m)}°${condition ? " " + condition : ""}`;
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

  // Typing anywhere focuses the search field.
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.length !== 1 || document.activeElement === input) return;
    if (/^(input|textarea|select)$/i.test(document.activeElement?.tagName)) return;
    input.focus();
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

  $("foot-note").textContent = "!bang в любом запросе · enter — искать";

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

  function shaderFrontColor() {
    const dark = document.documentElement.dataset.theme === "dark";
    return dark ? "#e8eae566" : "#17181666";
  }

  function mountShader() {
    const P = window.PaperShaders;
    const el = $("backdrop");
    if (!P) {
      el.classList.add("backdrop--fallback");
      return;
    }
    try {
      const speed = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 0.12;
      shaderMount = new P.ShaderMount(
        el,
        P.ditheringFragmentShader,
        {
          u_colorBack: P.getShaderColorFromString("#00000000"),
          u_colorFront: P.getShaderColorFromString(shaderFrontColor()),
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
        speed
      );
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
      shaderMount.setUniforms({
        u_colorFront: window.PaperShaders.getShaderColorFromString(shaderFrontColor()),
      });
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
})();
