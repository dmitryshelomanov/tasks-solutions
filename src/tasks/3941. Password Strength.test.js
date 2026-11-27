// https://leetcode.com/problems/password-strength/

/**
 * Password Strength
 *
 * Задача: Дана строка password. Сила пароля считается так:
 * - 1 балл за каждую уникальную строчную букву ('a'–'z')
 * - 2 балла за каждую уникальную заглавную букву ('A'–'Z')
 * - 3 балла за каждую уникальную цифру ('0'–'9')
 * - 5 баллов за каждый уникальный спецсимвол из "!@#$"
 * Каждый символ учитывается не больше одного раза.
 *
 * Вернуть целое число — силу пароля.
 *
 * Подход:
 *
 * Паттерны:
 * Сложность:
 */

import { expect, test } from "vitest";

/**
 * @param {string} password
 * @return {number}
 */
var passwordStrength = function (password) {
  let power = 0;

  const set = new Set([]);
  const specials = new Set(["!", "@", "#", "$"]);

  for (let char of password) {
    if (set.has(char)) continue;

    if (specials.has(char)) {
      power += 5;
    } else if (Number.isInteger(+char)) {
      power += 3;
    } else if (char >= "a" && char <= "z") {
      power += 1;
    } else if (char >= "A" && char <= "Z") {
      power += 2;
    }

    set.add(char);
  }

  return power;
};

test("passwordStrength", () => {
  expect(passwordStrength("aA1!")).toBe(11);
  expect(passwordStrength("bbB11#")).toBe(11);
});
