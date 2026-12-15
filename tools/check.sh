#!/bin/bash
# Проверка start page в настоящем браузере: поднимает headless Helium на
# временном профиле и прогоняет набор проверок через CDP.
#
#   ./tools/check.sh            — весь набор
#   ./tools/check.sh --keep     — не удалять профиль (для разбора)
#
# Код возврата: 0 — всё зелёное, 1 — есть падения.
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
hel="${HELIUM_BIN:-/Applications/Helium.app/Contents/MacOS/Helium}"
port="${CHECK_PORT:-9311}"
profile="$(mktemp -d "${TMPDIR:-/tmp}/startpage-check.XXXXXX")"
keep="${1:-}"

if [ ! -x "$hel" ]; then
  echo "нет Helium: $hel (задай HELIUM_BIN)" >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "нужен node для CDP-проверок" >&2
  exit 1
fi

"$hel" --headless=new --user-data-dir="$profile" --no-first-run \
  --no-default-browser-check --disable-gpu --remote-debugging-port="$port" \
  "file://$root/index.html" >/dev/null 2>&1 &
browser=$!
for _ in $(seq 1 40); do
  curl -sf --max-time 1 "http://127.0.0.1:$port/json/version" >/dev/null 2>&1 && break
  sleep 0.5
done

ws=$(curl -s --max-time 3 "http://127.0.0.1:$port/json/list" | node -e '
let data = ""; process.stdin.on("data", (c) => (data += c)).on("end", () => {
  const page = JSON.parse(data).find((t) => t.type === "page");
  process.stdout.write(page ? page.webSocketDebuggerUrl : "");
});')

if [ -z "$ws" ]; then
  echo "страница не поднялась на порту $port" >&2
  kill "$browser" 2>/dev/null
  exit 1
fi

node --input-type=module - "$ws" "$root" <<'NODE'
const [ws, root] = process.argv.slice(2);
const socket = new WebSocket(ws);
let seq = 0;
const waiting = new Map();
const failed = [];
const problems = [];

const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++seq;
    waiting.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    waiting.get(message.id)(message);
    waiting.delete(message.id);
    return;
  }
  if (message.method === "Runtime.exceptionThrown") {
    problems.push(
      "исключение: " +
        (message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text).split("\n")[0]
    );
  }
  if (message.method === "Network.responseReceived") {
    const { status, url } = message.params.response;
    if (status >= 400 && url.startsWith("file://")) failed.push(`${status} ${url.split("/").pop()}`);
  }
  if (message.method === "Network.loadingFailed") failed.push(message.params.errorText);
};

const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
  if (!ok) problems.push(name + (detail ? ": " + detail : ""));
};

socket.onopen = async () => {
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Network.enable");
  await send("DOM.enable");
  await send("CSS.enable");
  await send("Page.reload", { ignoreCache: true });
  await wait(3000);

  const evaluate = async (expression) => {
    const answer = await send("Runtime.evaluate", { returnByValue: true, expression });
    if (answer.result?.exceptionDetails) return "ИСКЛЮЧЕНИЕ: " + answer.result.exceptionDetails.text;
    return answer.result?.result?.value;
  };

  /* ---- стартовая страница ---- */
  const groups = JSON.parse(await evaluate(
    "JSON.stringify([...document.querySelectorAll('.group__title')].map((t) => t.textContent))"
  ));
  check("группы ссылок отрисованы", groups.length > 0, groups.join(" / "));

  const links = JSON.parse(await evaluate(
    `JSON.stringify([...document.querySelectorAll('.group__list a')].map((a) => a.textContent.trim()))`
  ));
  check("ссылки на месте", links.length >= 4, `${links.length} шт.`);

  check(
    "логотипы загрузились",
    (await evaluate(`[...document.querySelectorAll('.icon-stack img')].every((i) => i.complete && i.naturalWidth > 0)`)) === true
  );

  check("дата по-русски", /^(Понедельник|Вторник|Среда|Четверг|Пятница|Суббота|Воскресенье)/.test(
    await evaluate("document.getElementById('date').textContent")
  ), await evaluate("document.getElementById('date').textContent"));

  const weather = await evaluate("document.getElementById('weather-text').textContent");
  check("погода с городом и °C", weather.includes("°C") && weather.includes("Москва"), weather || "(пусто)");

  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await wait(250);
  const dark = await evaluate("document.documentElement.dataset.theme");
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await wait(250);
  const light = await evaluate("document.documentElement.dataset.theme");
  check("тема следует за системой", dark === "dark" && light === "light", `${dark} → ${light}`);

  check("«/» уводит фокус в поиск", (await evaluate(`(() => {
    const input = document.getElementById('q');
    input.value = '';
    input.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', bubbles: true }));
    return document.activeElement === input && input.value === '';
  })()`)) === true);

  check("«/» работает и вне поля", (await evaluate(`(() => {
    const input = document.getElementById('q');
    input.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Slash', code: 'Slash', bubbles: true }));
    return document.activeElement === input;
  })()`)) === true);

  check("Esc очищает поиск", (await evaluate(`(() => {
    const input = document.getElementById('q');
    input.value = 'test';
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return input.value === '';
  })()`)) === true);

  check("фон живой или явно отключён", (await evaluate(`(() => {
    const el = document.getElementById('backdrop');
    return !!(el.paperShaderMount || el.classList.contains('backdrop--fallback'));
  })()`)) === true, await evaluate(`(() => {
    const el = document.getElementById('backdrop');
    return el.paperShaderMount ? 'шейдер, speed ' + el.paperShaderMount.speed : 'CSS-заглушка';
  })()`));

  // Страница должна сама перечитаться, если конфиг сохранили в другой вкладке.
  await evaluate("window.__marker = 1; Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); localStorage.setItem('startpage-config-saved-at', String(Date.now())); 'ok'");
  await evaluate("window.dispatchEvent(new Event('focus')); 'ok'");
  await wait(1500);
  check("перечитывает конфиг при возврате", (await evaluate("String(window.__marker)")) === "undefined");

  /* ---- конфигуратор ---- */
  await send("Page.navigate", { url: `file://${root}/config.html` });
  await wait(2500);

  const arrows = await evaluate("document.querySelectorAll('.cfg-move').length");
  check("стрелки в конфигураторе", Number(arrows) > 0, `${arrows} шт.`);

  check("кнопка «Сохранить» видна", (await evaluate(`(() => {
    const b = document.getElementById('cfg-save');
    return !!b && !b.hidden;
  })()`)) === true);

  const bangRows = await evaluate("document.querySelectorAll('.cfg-row--bang .cfg-remove').length");
  check("у bang-строки есть удаление", Number(bangRows) > 0, `${bangRows} шт.`);

  const doc = await send("DOM.getDocument", { depth: -1 });
  const bangRow = await send("DOM.querySelector", {
    nodeId: doc.result.root.nodeId,
    selector: ".cfg-row--bang",
  });
  if (bangRow.result?.nodeId) {
    await send("CSS.forcePseudoState", {
      nodeId: bangRow.result.nodeId,
      forcedPseudoClasses: ["hover"],
    });
    await wait(150);
    const opacity = await evaluate(
      "getComputedStyle(document.querySelector('.cfg-row--bang .cfg-remove')).opacity"
    );
    check("× у bang проявляется при наведении", Number(opacity) > 0.5, `opacity ${opacity}`);
  } else {
    check("× у bang проявляется при наведении", false, "нет строк bang");
  }

  console.log("");
  if (failed.length) console.log("сбои загрузки file://:", [...new Set(failed)].join(", "));
  if (problems.length) {
    console.log("падений:", problems.length);
    process.exitCode = 1;
  } else {
    console.log("всё зелёное");
  }
  socket.close();
  process.exit(process.exitCode || 0);
};

setTimeout(() => {
  console.log("FAIL  таймаут проверки");
  process.exit(1);
}, 60000);
NODE
status=$?
kill "$browser" 2>/dev/null
wait "$browser" 2>/dev/null
[ "$keep" = "--keep" ] || rm -rf "$profile" 2>/dev/null || true
exit $status
