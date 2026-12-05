/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const test = require('node:test');
require('../fixtures/load-typescript.cjs');
const {
  DMV_SHARE_URL,
  DMV_SHARE_URL_LABEL,
  DMV_SHARE_BRAND,
  DMV_SHARE_CTA,
  formatExamDuration,
  formatExamDate,
  formatCorrectRate,
  buildExamShareText,
  buildExamCardFields,
  buildPracticeCardFields,
} = require('../../components/dmv/dmvShareCard.ts');

test('share card fixed copy matches the approved wording', () => {
  assert.equal(DMV_SHARE_URL, 'https://openaa.com/dmv');
  assert.equal(DMV_SHARE_URL_LABEL, 'openaa.com/dmv');
  assert.equal(DMV_SHARE_BRAND, 'OpenAA · DMV 中英文题库');
  assert.equal(DMV_SHARE_CTA, '免费练题，扫码试试！');
});

test('formatExamDuration renders seconds, whole minutes and mixed durations', () => {
  assert.equal(formatExamDuration(0), '0秒');
  assert.equal(formatExamDuration(45), '45秒');
  assert.equal(formatExamDuration(60), '1分钟');
  assert.equal(formatExamDuration(205), '3分25秒');
  assert.equal(formatExamDuration(-5), '0秒');
});

test('formatExamDate pads month and day', () => {
  assert.equal(formatExamDate(new Date(2026, 11, 5)), '2026-12-05');
  assert.equal(formatExamDate(new Date(2026, 0, 9)), '2026-01-09');
});

test('buildExamShareText includes score, sign score, outcome and the dmv link', () => {
  const text = buildExamShareText({
    correct: 17,
    total: 20,
    signCorrect: 3,
    signTotal: 4,
    passed: true,
  });
  assert.ok(text.includes('17/20'));
  assert.ok(text.includes('交通标志 3/4'));
  assert.ok(text.includes('通过'));
  assert.ok(text.includes('https://openaa.com/dmv'));
});

test('formatCorrectRate rounds and guards zero totals', () => {
  assert.equal(formatCorrectRate(17, 20), 85);
  assert.equal(formatCorrectRate(1, 3), 33);
  assert.equal(formatCorrectRate(0, 0), 0);
});

test('buildExamCardFields maps pass/fail to badge and builds the detail line', () => {
  const passed = buildExamCardFields({ correct: 17, total: 20, signCorrect: 3, signTotal: 4, passed: true }, 205, new Date(2026, 11, 5));
  assert.equal(passed.heading, '模拟考试成绩');
  assert.equal(passed.badgeText, '✓ 已通过');
  assert.equal(passed.badgeTone, 'green');
  assert.ok(passed.detailText.includes('交通标志 3/4'));
  assert.ok(passed.detailText.includes('用时 3分25秒'));
  assert.ok(passed.detailText.includes('2026-12-05'));

  const failed = buildExamCardFields({ correct: 9, total: 20, signCorrect: 1, signTotal: 4, passed: false }, 60, new Date(2026, 11, 5));
  assert.equal(failed.badgeTone, 'amber');
});

test('buildPracticeCardFields uses a correct-rate badge and count detail', () => {
  const fields = buildPracticeCardFields('笔试练习成绩', { correct: 17, total: 20, wrong: 3 }, new Date(2026, 11, 5));
  assert.equal(fields.heading, '笔试练习成绩');
  assert.equal(fields.badgeText, '正确率 85%');
  assert.equal(fields.badgeTone, 'blue');
  assert.ok(fields.detailText.includes('共 20 题'));
  assert.ok(fields.detailText.includes('答错 3 题'));
});
