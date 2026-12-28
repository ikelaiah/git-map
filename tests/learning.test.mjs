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

test("command copy controls distinguish templates from runnable examples", () => {
  const context = {};
  vm.runInNewContext(read("src/command-guide.js"), context);
  for (const command of ["git add <file>", "git switch <branch>", 'git commit -m "message"']) {
    const markup = context.commandCopyMarkup(command);
    assert.match(markup, />Copy template<\/button>/);
    assert.match(markup, /Replace /);
    assert.doesNotMatch(markup, /<file>|<branch>/);
  }
  assert.match(context.commandCopyMarkup("git pull"), />Copy<\/button>/);
});

test("the mobile settings disclosure follows viewport changes", () => {
  const settings = { open: true };
  let resize;
  const media = { matches: true, addEventListener: (_, callback) => { resize = callback; } };
  vm.runInNewContext(read("src/onboarding.js"), {
    document: { querySelector: selector => selector === ".map-settings" ? settings : null },
    window: { matchMedia: () => media }
  });
  assert.equal(settings.open, false);
  media.matches = false;
  resize();
  assert.equal(settings.open, true);
});

test("the daily journey and clean-status link use the recommended pull variant", () => {
  const { gitMapData } = loadBrowserGlobals(["src/data.js"]);
  const clean = gitMapData.statusScenarios.find(scenario => scenario.id === "clean");
  const command = gitMapData.commands.find(item => item.id === clean.commandId);
  assert.equal(command.command, "git pull --ff-only");
  assert.ok(clean.next.includes(command.command));
  assert.equal(gitMapData.commandJourneys[0].steps[0].commandId, command.id);
});
