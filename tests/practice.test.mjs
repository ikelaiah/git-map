import { test } from "node:test";
import assert from "node:assert/strict";
import { loadBrowserGlobals } from "./helpers.mjs";

const { gitPracticeData: lessons, gitPractice, gitMapData, gitBranchMapModel } =
  loadBrowserGlobals(["src/data.js", "src/branch-map-model.js", "src/practice-data.js", "src/practice-model.js"]);
const { answer, branchProgress } = gitPractice;
const { initialState, cloneState } = gitBranchMapModel;

test("each practice step has a hint and each choice has actionable feedback", () => {
  const known = new Set(["status", "diff", "diff-staged", ...gitMapData.commands.map(command => command.id)]);
  for (const lesson of lessons) {
    assert.ok(lesson.title && lesson.goal && lesson.recap && lesson.steps.length);
    for (const step of lesson.steps) {
      assert.ok(step.question && step.hint);
      if (lesson.sandbox) continue;
      assert.equal(step.choices.filter(choice => choice.correct).length, 1);
      assert.ok(step.choices.length > 1);
      assert.equal(new Set(step.choices.map(choice => choice.id)).size, step.choices.length);
      for (const choice of step.choices) {
        assert.ok(known.has(choice.id), choice.id);
        assert.ok(choice.feedback.trim());
      }
    }
  }
});

test("wrong answers allow retries and only correct commands advance the lesson", () => {
  const solutions = [["status", "add", "commit"], ["restore-staged", "diff-staged"]];
  solutions.forEach((solution, i) => {
    const lesson = lessons[i];
    let step = 0;
    for (const id of solution) {
      const choices = lesson.steps[step].choices;
      const wrong = choices.findIndex(choice => choice.id !== id);
      assert.equal(answer(lesson, step, wrong).step, step);
      assert.equal(answer(lesson, step, wrong).command, null);
      const result = answer(lesson, step, choices.findIndex(choice => choice.id === id));
      assert.equal(result.command, id);
      step = result.step;
    }
    assert.equal(step, lesson.steps.length);
    assert.equal(answer(lesson, step, 0), null);
  });
});

test("branch progress follows the sandbox through switching, undo and restart", () => {
  const graph = cloneState(initialState);
  const progress = () => branchProgress(initialState, graph).step;
  assert.equal(progress(), 0);
  const feature = { name: "feature", base: "c2", head: "c2" };
  graph.branches.push(feature);
  graph.currentBranch = feature.name;
  assert.equal(progress(), 1);
  graph.currentBranch = "main";
  assert.equal(progress(), 1);
  assert.equal(branchProgress(initialState, graph).switchTo, feature.name);
  graph.currentBranch = feature.name;
  const beforeCommit = cloneState(graph);
  graph.commits.push({ id: "c4", branch: feature.name, parents: ["c2"], type: "commit" });
  feature.head = "c4";
  assert.equal(progress(), 2);
  graph.currentBranch = "main";
  assert.equal(progress(), lessons[2].steps.length);
  assert.equal(branchProgress(graph, graph).step, 0);
  assert.equal(branchProgress(initialState, beforeCommit).step, 1);
  graph.branches[0].head = "c5";
  assert.equal(progress(), 0);
});
