---
title: Утечки памяти и профилирование (браузер и Node)
description: План ответа на собесе — утечки памяти, GC, DevTools, Clinic.js, CPU/heap-профили в браузере и Node.js
---

# Утечки памяти и профилирование (браузер и Node)

Как отвечать на вопрос «как искать утечки и профилировать» на собесе: что такое утечка в JS, универсальный план диагностики, типичные причины и **инструменты профилирования** в браузере и в Node.

## Что такое утечка в JavaScript

Сборщик мусора (GC) освобождает объекты, которые **недостижимы** из корней (глобалы, стек, замыкания активных колбэков, DOM и т.п.). Утечка — когда объект **должен** был стать недостижимым, но на него всё ещё есть живая ссылка. Симптом: при повторении одного и того же сценария heap / RSS растёт и не возвращается.

Кратко про GC в движке: [JS-движки и браузерные движки](../web/js-and-browser-engines.md).

**Профилирование** рядом с утечками: на собесе часто смешивают «память» и «тормоза». Сначала отделяй классы проблем:

| Симптом | Куда смотреть |
| --- | --- |
| Heap/RSS растёт со временем | утечка / unbounded cache |
| Высокий CPU, «горячие» функции | CPU-профиль / flamegraph |
| Долгие паузы, пилы на графике | GC pressure (часто следствие аллокаций) |
| Высокая latency при низкой CPU | async I/O, event loop delay, блокировки |

## План ответа на собесе

Универсальный каркас (1–2 минуты + детали по среде):

1. **Симптомы** — рост heap/RSS, OOM, деградация FPS/латентности, «после N открытий модалки память не падает».
2. **Воспроизвести цикл** — открыть/закрыть экран, N запросов, connect/disconnect — одно действие много раз; под нагрузкой — `autocannon` / `wrk`.
3. **Измерить до/после** — snapshot или `memoryUsage`; где можно — принудительный GC, чтобы отсеять шум.
4. **Сравнить** — какие объекты растут по количеству, цепочка удержания (retention path): кто держит ссылку.
5. **Назвать причины и фикс** — listeners, таймеры, кэши без лимита, emitter без `off`, detached DOM / отсутствие cleanup в SPA.
6. **Профилактика** — cleanup на unmount, `WeakMap`/`WeakRef` где уместно, bounded cache (TTL/LRU), лимиты на подписки.

Дальше углубляйся в браузер или Node — в зависимости от стека вакансии.

---

## Профилирование в браузере

### Performance (CPU и timeline)

- **DevTools → Performance** — запись сценария: Main thread, flame chart, Scripting / Rendering / Painting.
- Смотрим длинные задачи (`Long Task`), forced reflow (layout thrashing), частый GC.
- **Performance Monitor** (More tools) — live CPU, JS heap, DOM nodes, listeners — удобно поймать рост nodes/listeners без полного snapshot.
- **Lighthouse / Performance Insights** — быстрый обзор bottlenecks; для утечек обычно недостаточно.

### Memory (heap)

- **Heap snapshot** — снимок до/после сценария → **Comparison**. Ищем типы с растущим `# Delta`, смотрим **Retainers** (кто держит).
- **Allocation instrumentation on timeline** — жёлтые/синие столбики: что выделилось и не освободилось во время действия.
- **Allocation sampling** — дешевле по overhead, стеки аллокаций (хорош на больших приложениях).
- Фильтр **Detached** в snapshot — отсоединённые DOM-узлы, классика SPA-утечек.

Практический ритуал на собесе:

1. Открыть страницу, дать прогреться, при желании «Collect garbage» в Memory.
2. Snapshot #1.
3. Повторить действие 10–50 раз (открыть/закрыть модалку, сменить роут).
4. Snapshot #2 → Comparison → Retainers → фикс.

### Другие полезные панели

- **Coverage** — мёртвый JS/CSS (не про утечки, но про вес и парсинг).
- **React DevTools Profiler** — лишние рендеры (CPU), не heap; косвенно меньше аллокаций.
- **Chrome `chrome://tracing` / about:tracing** — низкоуровнево, редко на фронтовых собесах.

### Типичные причины утечек (браузер)

- Слушатели без `removeEventListener` (и анонимные колбэки без того же reference).
- Таймеры: `setInterval` / рекурсивный `setTimeout` без `clear*`.
- Замыкания, держащие большие объекты или узлы DOM дольше нужного.
- **Detached DOM** — узел убран из дерева, но на него ссылается JS.
- Глобальные / модульные кэши без вытеснения.
- SPA без cleanup при unmount / смене роута (см. [Effects и lifecycle](../react/effects-and-lifecycle.md)).

### Пример: listener и interval

```javascript
// Утечка: каждый mount добавляет listener и interval без снятия
function setupLeaky(button) {
  button.addEventListener('click', () => console.log('click'));
  setInterval(() => console.log('tick'), 1000);
}

// Фикс: сохранить ссылки и снять в cleanup
function setupSafe(button) {
  const onClick = () => console.log('click');
  const id = setInterval(() => console.log('tick'), 1000);
  button.addEventListener('click', onClick);

  return () => {
    button.removeEventListener('click', onClick);
    clearInterval(id);
  };
}
```

В React cleanup обычно в `return` у `useEffect`.

---

## Профилирование в Node.js

Сначала нагрузка, потом профиль. Без воспроизводимого сценария (HTTP-бенч, воркер, скрипт) цифры бессмысленны.

```bash
# нагрузка на HTTP-сервис (часто рядом с Clinic)
npx autocannon -c 50 -d 20 http://localhost:3000
# или wrk
```

### Clinic.js (Doctor, Flame, HeapProfiler, Bubbleprof)

Классика на Node-собесах. Suite от NearForm: ставишь `npm i -g clinic`, гоняешь под нагрузкой, смотришь HTML-отчёт. Проект **слабо поддерживается** на новых Node — на собесе всё равно ждут название и «зачем какой инструмент».

| Команда | Зачем |
| --- | --- |
| `clinic doctor` | Общая диагностика: CPU, память, event loop delay, active handles → эвристики и рекомендация «что копать дальше» |
| `clinic flame` | CPU flamegraph — горячие функции / sync-блокировки event loop |
| `clinic heapprofiler` | Flamegraph **аллокаций** — кто больше всего выделяет память (не то же самое, что leak, но путь к GC pressure) |
| `clinic bubbleprof` | Async-latency / bubble graph через `async_hooks` — где «застряли» промисы, I/O, таймеры |

```bash
clinic doctor --autocannon [ / ] -- node server.js
clinic flame -- node server.js
clinic heapprofiler -- node server.js
clinic bubbleprof -- node server.js
```

Типичный рассказ: «Сначала `doctor` — понять класс проблемы; если CPU — `flame`; если память/аллокации — `heapprofiler` + heap snapshot; если странные задержки при низкой CPU — `bubbleprof`».

### Встроенные инструменты Node / V8

Часто важнее Clinic в проде и в новых версиях Node:

| Инструмент | Зачем |
| --- | --- |
| `node --inspect` / `--inspect-brk` | Chrome DevTools: CPU profile, Memory, как в браузере |
| `process.memoryUsage()` / `process.cpuUsage()` | Тренд heap/RSS/external под нагрузкой |
| `--heapsnapshot-signal=SIGUSR2` | Снять `.heapsnapshot` с живого процесса без рестарта |
| `v8.writeHeapSnapshot()` | Снимок из кода / по метрике / endpoint’у |
| `node --cpu-prof` / `--heap-prof` | Профили в файл (`.cpuprofile` / `.heapprofile`), открыть в DevTools |
| `node --prof` + tick processor | Классический V8 CPU log (более низкоуровнево) |
| `--trace-gc` / `--trace-gc-verbose` | Лог пауз и типов GC |
| `why-is-node-running` | После `server.close()` — какие handles ещё держат процесс |

```javascript
const v8 = require('v8');
const fs = require('fs');

// Быстрый чек тренда
setInterval(() => {
  const m = process.memoryUsage();
  console.log({
    heapUsedMb: Math.round(m.heapUsed / 1e6),
    rssMb: Math.round(m.rss / 1e6),
    externalMb: Math.round(m.external / 1e6),
  });
}, 5000);

// Снимок по требованию (осторожно в проде — стоп-the-world)
function dumpHeap(tag = 'manual') {
  const file = v8.writeHeapSnapshot();
  console.log('heap snapshot', tag, file);
  return file;
}
```

```bash
node --inspect --heapsnapshot-signal=SIGUSR2 server.js
# в другом терминале:
kill -USR2 <pid>
```

### Другие инструменты, которые хорошо звучат на собесе

- **`0x`** — простые flamegraph’ы для Node (альтернатива `clinic flame`).
- **`clinic`-подобные метрики вручную** — `perf_hooks.monitorEventLoopDelay`, `performance.eventLoopUtilization()` (ELU).
- **APM** (Datadog, New Relic, OpenTelemetry) — непрерывные профили/heap в проде, не замена локальному snapshot’у.
- **`heapdump` / `memwatch-next`** — исторические пакеты; сегодня чаще `v8.writeHeapSnapshot` + DevTools Comparison.

### Типичные причины утечек (Node)

- `EventEmitter` / потоки: `on` без `off`, особенно на `server` / `process` / shared bus.
- Неограниченные `Map`/`Set`/кэши без TTL и лимита.
- Незакрытые handles: таймеры, сокеты, `fs.watch`, соединения в пуле.
- Замыкания в долгоживущих сервисах с большими буферами/контекстами.
- Случайные глобалы / module-level массивы, которые только растут.

### Пример: emitter и unbounded cache

```javascript
const { EventEmitter } = require('events');
const bus = new EventEmitter();

// Утечка: на каждый connect — новый listener, старые не снимаются
function onConnectLeaky(socket) {
  bus.on('broadcast', (msg) => socket.write(msg));
}

// Фикс: снять listener при disconnect
function onConnectSafe(socket) {
  const handler = (msg) => socket.write(msg);
  bus.on('broadcast', handler);
  socket.on('close', () => bus.off('broadcast', handler));
}

// Утечка: кэш только растёт
const cache = new Map();
function getLeaky(key, load) {
  if (!cache.has(key)) cache.set(key, load());
  return cache.get(key);
}

// Фикс: простой лимит (в бою — LRU / TTL)
const MAX = 1000;
function getBounded(key, load) {
  if (cache.has(key)) return cache.get(key);
  if (cache.size >= MAX) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  const value = load();
  cache.set(key, value);
  return value;
}
```

---

## Чеклист для собеса (коротко)

- Утечка = достижимый объект, который уже не нужен; GC его не заберёт.
- Отличай leak / CPU bottleneck / GC pressure / async latency — разные инструменты.
- Браузер: Performance (CPU) + Memory (snapshot / allocation) + Performance Monitor (nodes/listeners).
- Node: нагрузка (`autocannon`) → `clinic doctor` как triage → `flame` / `heapprofiler` / `bubbleprof`; плюс `--inspect`, `--cpu-prof`/`--heap-prof`, `writeHeapSnapshot`.
- Clinic на собесе называть можно, но знать и встроенные флаги V8/Node.
- Фикс почти всегда: явный cleanup, bounded cache, слабые ссылки где уместно.
- В React/SPA — cleanup в `useEffect`; в Node — `off` + закрытие handles (`why-is-node-running`).

## Связанные материалы

- [Вопросы с собеседований §21](./interview-questions.md#21-как-дебажить-приложение-и-находить-утечки-памяти) — краткий тезисный ответ
- [Effects и lifecycle (React)](../react/effects-and-lifecycle.md) — cleanup подписок и таймеров
- [JS-движки и браузерные движки](../web/js-and-browser-engines.md) — GC в V8
- [Event Loop](./event-loop.md) — таймеры и очереди как корни достижимости
