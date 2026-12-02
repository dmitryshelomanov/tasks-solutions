// https://leetcode.com/problems/minimum-size-subarray-sum/

/**
 * Minimum Size Subarray Sum (Medium)
 *
 * Задача: Дан массив положительных целых nums и целое target.
 * Найти минимальную длину непрерывного подмассива, сумма которого >= target.
 * Если такого подмассива нет — вернуть 0.
 *
 * Пример 1:
 * Input: target = 7, nums = [2,3,1,2,4,3]
 * Output: 2
 * Explanation: подмассив [4,3] имеет минимальную длину при сумме >= 7
 *
 * Пример 2:
 * Input: target = 4, nums = [1,4,4]
 * Output: 1
 *
 * Пример 3:
 * Input: target = 11, nums = [1,1,1,1,1,1,1,1]
 * Output: 0
 *
 * Подсказки:
 * 1. Два указателя left/right: расширяй окно вправо, добавляя nums[right] к сумме
 * 2. Пока сумма окна >= target — сжимай слева и обновляй минимальную длину
 * 3. Длина текущего окна: right - left + 1
 * 4. Инициализируй ответ Infinity (или nums.length + 1), в конце замени на 0, если не нашли
 *
 * Паттерны: #arrays, #sliding_window, #two_pointers
 * Сложность: O(n) time, O(1) space
 */

import { expect, test } from "vitest";

/**
 * @param {number} target
 * @param {number[]} nums
 * @return {number}
 */
var minSubArrayLen = function (target, nums) {
  let len = Infinity;
  let left = 0;
  let sum = 0;

  for (let right = 0; right < nums.length; right++) {
    sum += nums[right];

    while (sum >= target) {
      len = Math.min(len, right - left + 1);
      sum -= nums[left];
      left++;
    }
  }

  return len === Infinity ? 0 : len;
};

test("minSubArrayLen", () => {
  // Example 1
  expect(minSubArrayLen(7, [2, 3, 1, 2, 4, 3])).toBe(2);

  // Example 2
  expect(minSubArrayLen(4, [1, 4, 4])).toBe(1);

  // Example 3 — суммы никогда не хватает
  expect(minSubArrayLen(11, [1, 1, 1, 1, 1, 1, 1, 1])).toBe(0);

  // Весь массив целиком
  expect(minSubArrayLen(15, [1, 2, 3, 4, 5])).toBe(5);

  // Один элемент равен target
  expect(minSubArrayLen(5, [1, 2, 5, 3])).toBe(1);

  // Нужно несколько элементов в начале
  expect(minSubArrayLen(11, [1, 2, 3, 4, 5])).toBe(3);

  // Короткий хвост набирает сумму
  expect(minSubArrayLen(100, [1, 2, 50, 50])).toBe(2);
});
