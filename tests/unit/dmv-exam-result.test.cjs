/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
require("../fixtures/load-typescript.cjs");
const { buildResult } = require("../../features/dmv/examResult.ts");

test("sign questions in other categories count exactly once and use the same pass threshold", () => {
  const questions = Array.from({ length: 20 }, (_, i) => ({
    id: String(i), category: i < 2 ? "traffic-signs" : "turns",
    isRoadSign: i < 4, correctAnswerIndex: 0, tags: [],
  }));
  const answers = Object.fromEntries(questions.slice(4, 17).map(q => [q.id, 0]));
  answers[0] = 0;
  const result = buildResult(questions, answers);
  assert.equal(result.correct, 14);
  assert.equal(result.passed, false);
  assert.equal(result.signTotal, 4);
  assert.equal(result.signCorrect, 1);
  assert.deepEqual(result.categoryResults.find(g => g.category === "traffic-signs"),
    { category: "traffic-signs", total: 4, correct: 1 });
  assert.equal(result.categoryResults.reduce((sum, g) => sum + g.total, 0), 20);
  assert.equal(buildResult(questions, { ...answers, 2: 0 }).passed, true);
});
