// https://leetcode.com/problems/add-two-numbers/description/

/**
 * Сложить два числа, представленных связными списками
 *
 * Задача: Даны два непустых связных списка, представляющих два неотрицательных
 * целых числа. Цифры хранятся в обратном порядке, каждый узел содержит одну цифру.
 * Сложить два числа и вернуть сумму в виде связного списка (тоже в обратном порядке).
 *
 * Подход: Одновременный проход по обоим спискам с учётом переноса (carry).
 * На каждом шаге суммируем цифры текущих узлов и carry, создаём новый узел
 * с остатком от деления на 10, перенос — целая часть деления на 10.
 * Dummy-узел упрощает сборку результата.
 *
 * Паттерны: #linked_list, #two_pointers, #math
 * Сложность: O(max(m, n)) по времени, O(max(m, n)) по памяти
 */

import { expect, test } from "vitest";

function ListNode(val, next) {
  this.val = val === undefined ? 0 : val;
  this.next = next === undefined ? null : next;
}

/**
 * @param {ListNode} l1
 * @param {ListNode} l2
 * @return {ListNode}
 */
var addTwoNumbers = function (l1, l2) {
  let p1 = l1;
  let p2 = l2;
  let carry = 0;
  const dummy = new ListNode(0);
  let curr = dummy;

  // Идём, пока есть цифры или незакрытый перенос
  while (p1 || p2 || carry) {
    const sum = (p1?.val ?? 0) + (p2?.val ?? 0) + carry;

    curr.next = new ListNode(sum % 10);
    curr = curr.next;

    p1 = p1?.next;
    p2 = p2?.next;

    carry = Math.floor(sum / 10);
  }

  return dummy.next;
};

function fromArray(arr) {
  const dummy = new ListNode(0);
  let curr = dummy;
  for (const n of arr) {
    curr.next = new ListNode(n);
    curr = curr.next;
  }
  return dummy.next;
}

function toArray(node) {
  const out = [];
  while (node) {
    out.push(node.val);
    node = node.next;
  }
  return out;
}

function add(l1, l2) {
  return toArray(addTwoNumbers(fromArray(l1), fromArray(l2)));
}

test("addTwoNumbers", () => {
  // 342 + 465 = 807
  expect(add([2, 4, 3], [5, 6, 4])).toEqual([7, 0, 8]);

  expect(add([0], [0])).toEqual([0]);

  // 9999999 + 9999 = 10009998
  expect(add([9, 9, 9, 9, 9, 9, 9], [9, 9, 9, 9])).toEqual([
    8, 9, 9, 9, 0, 0, 0, 1,
  ]);

  // carry уходит в новый старший разряд
  expect(add([5], [5])).toEqual([0, 1]);

  // разная длина списков
  expect(add([1, 8], [0])).toEqual([1, 8]);
  expect(add([9, 9], [1])).toEqual([0, 0, 1]);

  // один список длиннее и с переносами
  expect(
    add(
      [
        1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 0, 0, 1,
      ],
      [5, 6, 4],
    ),
  ).toEqual([
    6, 6, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 1,
  ]);
});
