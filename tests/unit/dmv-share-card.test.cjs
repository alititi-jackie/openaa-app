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
  buildExamShareText,
} = require('../../components/dmv/dmvShareCard.ts');

test('share card fixed copy matches the approved wording', () => {
  assert.equal(DMV_SHARE_URL, 'https://openaa.com/dmv');
  assert.equal(DMV_SHARE_URL_LABEL, 'openaa.com/dmv');
  assert.equal(DMV_SHARE_BRAND, 'OpenAA · DMV 中英文题库');
  assert.equal(DMV_SHARE_CTA, '扫码去练练，争取一次过');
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
    durationSeconds: 200,
    finishedAt: new Date(2026, 11, 5),
    showName: false,
    nickname: null,
  });
  assert.ok(text.includes('17/20'));
  assert.ok(text.includes('交通标志 3/4'));
  assert.ok(text.includes('通过'));
  assert.ok(text.includes('https://openaa.com/dmv'));
});
