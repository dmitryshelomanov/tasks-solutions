// https://leetcode.com/problems/minimum-rotations-to-dial-a-number-i/

/**
 * Minimum Rotations to Dial a Number I
 *
 * Задача: Дана строка s длины 10, состоящая из цифр ('0'–'9').
 * Циферблат содержит цифры 0–9 по кругу (0 и 9 соседние).
 * Указатель изначально на 0.
 *
 * Чтобы набрать каждую цифру s по порядку, нужно повернуть указатель
 * к этой цифре. Один поворот — на соседнюю цифру; можно крутить
 * в любую сторону. Если указатель уже на нужной цифре — 0 поворотов.
 *
 * Вернуть минимальное суммарное число поворотов, чтобы набрать весь s.
 *
 * Пример 1:
 * Input: s = "0192837465"
 * Output: 25
 * (0→0:0, 0→1:1, 1→9:2, 9→2:3, 2→8:4, 8→3:5, 3→7:4, 7→4:3, 4→6:2, 6→5:1)
 *
 * Пример 2:
 * Input: s = "1200210200"
 * Output: 12
 *
 * Подсказки:
 * 1. Расстояние между цифрами a и b по прямой: |a - b|]
 * 2. Циферблат круглый (10 цифр), альтернативный путь: 10 - |a - b|
 * 3. Минимум между двумя цифрами: Math.min(|a - b|, 10 - |a - b|)
 * 4. Иди по символам s слева направо, накапливая min-расстояние
 *    от предыдущей позиции (старт — 0)
 *
 * Паттерны: #math, #string, #greedy
 * Сложность: O(n) time, O(1) space
 */

import { expect, test } from "vitest";

/**
 * @param {string} s
 * @return {number}
 */
var minRotations = function (s) {
  let op = 0;

  for (let i = 0; i < s.length; i++) {
    const num = +s[i];
    const prev = +s[i - 1] || 0;
    const diff = Math.abs(prev - num);

    op += Math.min(10 - diff, diff);
  }

  return op;
};

test("minRotations", () => {
  // Example 1
  expect(minRotations("0192837465")).toBe(25);

  // Example 2
  expect(minRotations("1200210200")).toBe(12);

  // Все нули — указатель уже на месте
  expect(minRotations("0000000000")).toBe(0);

  // Только первый переход 0→5, дальше без поворотов
  expect(minRotations("5555555555")).toBe(5);

  // Каждый шаг на 1: 0→1→2→…→9→0
  expect(minRotations("1234567890")).toBe(10);

  // Чередование 9 и 0: каждый шаг расстояние 1
  expect(minRotations("9090909090")).toBe(10);

  // Дальний край через короткий путь 0→9→8→7→6→5
  expect(minRotations("9876543210")).toBe(10);

  // Повтор одной цифры после первого набора
  expect(minRotations("1111111111")).toBe(1);
});
