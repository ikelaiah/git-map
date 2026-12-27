import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { loadBrowserGlobals } from "./helpers.mjs";

const read = file => fs.readFileSync(file, "utf8");

test("every mapped command has a collapsible guide and a complete spotlight", () => {
  const window = loadBrowserGlobals(["src/data.js"]);
  const context = { window };
  vm.runInNewContext(read("src/command-guide.js"), context);
  for (const command of window.gitMapData.commands) {
    const guide = context.renderCommandGuide(command);
    const spotlight = context.spotlightMarkup(command);
    assert.match(guide, /<details class="command-guide">/);
    assert.doesNotMatch(spotlight, /<details/);
    for (const section of ["before", "after", "effect", "verify", "undo"]) {
      const text = context.escapeHtml(command.preview[section]);
      assert.ok(guide.includes(text), command.id);
      assert.ok(spotlight.includes(text), command.id);
    }
    if (command.caution) assert.ok(spotlight.includes(context.escapeHtml(command.caution)));
  }
});

function visit(page, localStorage) {
  const html = read(page);
  assert.ok(html.includes('src="src/onboarding.js"'));
  const hint = {
    hidden: true,
    dataset: { hint: html.match(/data-hint="([^"]+)"/)[1] },
    querySelector: () => ({ addEventListener: (_, handler) => { hint.dismiss = handler; } })
  };
  vm.runInNewContext(read("src/onboarding.js"), {
    document: { querySelector: selector => selector === "#start-here" ? hint : null },
    window: { localStorage }
  });
  return hint;
}

test("each page remembers only its own dismissed hint", () => {
  const flags = new Map();
  const storage = { getItem: key => flags.get(key), setItem: (key, value) => flags.set(key, value) };
  for (const page of ["index.html", "branch-map.html", "panic.html"]) {
    const hint = visit(page, storage);
    assert.equal(hint.hidden, false);
    hint.dismiss();
    assert.equal(visit(page, storage).hidden, true);
  }
});

test("hints still work for the current visit without browser storage", () => {
  const hint = visit("index.html", undefined);
  assert.equal(hint.hidden, false);
  hint.dismiss();
  assert.equal(hint.hidden, true);
});
