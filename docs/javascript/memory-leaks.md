---
title: Утечки памяти (браузер и Node)
description: План ответа на собеседовании про утечки памяти — GC, DevTools, типичные причины в браузере и Node.js
---

# Утечки памяти (браузер и Node)

Как отвечать на вопрос «как искать утечки памяти» на собесе: что это в JS, универсальный план диагностики, типичные причины и инструменты в браузере и в Node.

## Что такое утечка в JavaScript

Сборщик мусора (GC) освобождает объекты, которые **недостижимы** из корней (глобалы, стек, замыкания активных колбэков, DOM и т.п.). Утечка — когда объект **должен** был стать недостижимым, но на него всё ещё есть живая ссылка. Симптом: при повторении одного и того же сценария heap / RSS растёт и не возвращается.

Кратко про GC в движке: [JS-движки и браузерные движки](../web/js-and-browser-engines.md).

## План ответа на собесе

Универсальный каркас (1–2 минуты + детали по среде):

1. **Симптомы** — рост heap/RSS со временем, OOM, деградация FPS/латентности, «после N открытий модалки память не падает».
2. **Воспроизвести цикл** — открыть/закрыть экран, N запросов, connect/disconnect — одно действие много раз.
3. **Измерить до/после** — snapshot или `memoryUsage`; где можно — принудительный GC, чтобы отсеять шум.
4. **Сравнить** — какие объекты растут по количеству, цепочка удержания (retention path): кто держит ссылку.
5. **Назвать причины и фикс** — listeners, таймеры, кэши без лимита, emitter без `off`, detached DOM / отсутствие cleanup в SPA.
6. **Профилактика** — cleanup на unmount, `WeakMap`/`WeakRef` где уместно, bounded cache (TTL/LRU), лимиты на подписки.

Дальше углубляйся в браузер или Node — в зависимости от стека вакансии.

## Браузер

### Типичные причины

- Слушатели без `removeEventListener` (и анонимные колбэки, которые нельзя снять тем же reference).
- Таймеры: `setInterval` / рекурсивный `setTimeout` без `clear*`.
- Замыкания, держащие большие объекты или узлы DOM дольше нужного.
- **Detached DOM** — узел убран из дерева, но на него ссылается JS (кэш, closure, массив).
- Глобальные / модульные кэши без вытеснения.
- SPA: подписки и сайд-эффекты без cleanup при смене роута / unmount (см. [Effects и lifecycle](../react/effects-and-lifecycle.md)).

### Инструменты

- **DevTools → Memory → Heap snapshot** — снимок до и после сценария, сравнение; смотрим растущие типы и Retainers.
- **Allocation instrumentation on timeline** / Allocation sampling — что выделяется и не отпускается во время действия.
- Performance: косвенно — долгий GC, jank при thrashing памяти.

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

В React cleanup обычно в `return` у `useEffect` — иначе утечки и обновления размонтированного компонента.

## Node.js

### Типичные причины

- `EventEmitter` / потоки: `on` без `off` / `removeAllListeners`, особенно на долгоживущих объектах (`server`, `process`, shared bus).
- Неограниченные `Map`/`Set`/массивы-кэши (сессии, результаты запросов) без TTL и лимита размера.
- Незакрытые handles: таймеры, сокеты, `fs` watchers, открытые соединения в пуле.
- Замыкания в долгоживущих сервисах, держащие большие буферы/контексты запросов.
- Случайные глобалы (`global.*`, забытый `module`-level массив, который только растёт).

### Инструменты

- **`process.memoryUsage()`** — `heapUsed`, `rss`, `external`; смотреть тренд под нагрузкой.
- **`node --inspect`** (или `--inspect-brk`) → Chrome DevTools → Memory: те же heap snapshots, что в браузере.
- **Heap snapshot на сигнал** — `--heapsnapshot-signal=SIGUSR2` (удобно на живом процессе без перезапуска под inspector).
- Опционально: **clinic heapprofiler**, **heapdump** / `v8.writeHeapSnapshot()` — когда нужен файл снимка из CI или продакшен-подобных условий.

```javascript
// Быстрый чек тренда
setInterval(() => {
  const m = process.memoryUsage();
  console.log({
    heapUsedMb: Math.round(m.heapUsed / 1e6),
    rssMb: Math.round(m.rss / 1e6),
  });
}, 5000);
```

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

## Чеклист для собеса (коротко)

- Утечка = достижимый объект, который уже не нужен; GC его не заберёт.
- Сначала воспроизводимый цикл, потом измерение, потом сравнение snapshots.
- В браузере: Memory → heap snapshot / allocation; ищем listeners, timers, detached DOM, кэши.
- В Node: `memoryUsage` + `--inspect` / heap snapshot; ищем emitters, caches, незакрытые handles.
- Фикс почти всегда: явный cleanup, слабые ссылки где уместно, bounded cache.
- В React/SPA — cleanup в `useEffect` / при уходе со страницы.
- Отличать «утечку» от высокого, но стабильного потребления и от нормальных пиков до GC.

## Связанные материалы

- [Вопросы с собеседований §21](./interview-questions.md#21-как-дебажить-приложение-и-находить-утечки-памяти) — краткий тезисный ответ
- [Effects и lifecycle (React)](../react/effects-and-lifecycle.md) — cleanup подписок и таймеров
- [JS-движки и браузерные движки](../web/js-and-browser-engines.md) — GC в V8
- [Event Loop](./event-loop.md) — таймеры и очереди как корни достижимости
