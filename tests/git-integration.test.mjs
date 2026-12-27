import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { loadBrowserGlobals } from "./helpers.mjs";

const { panicData } = loadBrowserGlobals(["src/panic-data.js"]);

const gitExecutable = process.platform === "win32" ? "git.exe" : "git";
const gitAvailable = spawnSync(gitExecutable, ["--version"], { encoding: "utf8" }).status === 0;
const gitSkip = gitAvailable ? false : "Git executable was not found; real Git integration tests cannot run.";

function git(directory, args, { allowFailure = false } = {}) {
  const result = spawnSync(gitExecutable, args, { cwd: directory, encoding: "utf8" });
  if (!allowFailure && result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed:\n${result.stdout}\n${result.stderr}`);
  }
  return result;
}

function output(directory, args, options) {
  return git(directory, args, options).stdout.trim();
}

function readText(filePath) {
  return readFileSync(filePath, "utf8").replaceAll("\r\n", "\n");
}

function withTemporaryDirectory(run) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "git-map-integration-"));
  try {
    return run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function configureRepository(directory) {
  git(directory, ["config", "user.name", "Git Map test"]);
  git(directory, ["config", "user.email", "git-map@example.test"]);
}

function makeRepository(directory) {
  git(directory, ["init", "--initial-branch=main"]);
  configureRepository(directory);
  writeFileSync(path.join(directory, "README.md"), "base\n");
  git(directory, ["add", "README.md"]);
  git(directory, ["commit", "-m", "base"]);
}

function status(directory) {
  return output(directory, ["status", "--porcelain=v1"]);
}

test("wrong-branch recovery preserves staged work only with stash pop --index", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    git(directory, ["switch", "-c", "wrong-branch"]);
    writeFileSync(path.join(directory, "moved.txt"), "move me\n");
    git(directory, ["add", "moved.txt"]);
    git(directory, ["commit", "-m", "wrong branch commit"]);

    git(directory, ["reset", "--soft", "HEAD~1"]);
    assert.match(status(directory), /^A  moved\.txt$/m);
    git(directory, ["stash", "push", "-m", "move wrong commit"]);
    git(directory, ["switch", "main"]);
    git(directory, ["stash", "pop", "--index"]);

    assert.equal(readText(path.join(directory, "moved.txt")), "move me\n");
    assert.match(status(directory), /^A  moved\.txt$/m);
    git(directory, ["commit", "-m", "correct branch commit"]);
    assert.equal(output(directory, ["branch", "--show-current"]), "main");
    assert.match(output(directory, ["log", "--oneline", "-1"]), /correct branch commit/);
  });
});

// These cards use simple space-separated Git arguments. Never invoke a shell.
function runRecovery(directory, id, values = {}) {
  const card = panicData.recoveries.find(card => card.id === id);
  for (const { command } of card.commands) {
    const [program, ...args] = command.split(" ");
    assert.equal(program, "git");
    git(directory, args.map(arg => values[arg] ?? arg));
  }
}

for (const dirty of [false, true]) {
  test("moving main keeps commits and " + (dirty ? "pending edits" : "a clean tree"), { skip: gitSkip }, () => {
    withTemporaryDirectory((directory) => {
      makeRepository(directory);
      const base = output(directory, ["rev-parse", "HEAD"]);
      const file = path.join(directory, "README.md");
      for (const change of ["first", "second"]) {
        writeFileSync(file, change + "\n");
        git(directory, ["commit", "-am", change]);
      }
      const tip = output(directory, ["rev-parse", "HEAD"]);
      // Even if someone misses the clean-tree warning, the commands must preserve edits.
      if (dirty) {
        writeFileSync(file, "staged\n");
        git(directory, ["add", "README.md"]);
        writeFileSync(file, "unstaged\n");
      }
      runRecovery(directory, "panic-commit-on-main", {
        "<feature-branch>": "feature/rescued",
        "<main-original-sha>": base
      });
      assert.equal(output(directory, ["branch", "--show-current"]), "feature/rescued");
      assert.equal(output(directory, ["rev-parse", "main"]), base);
      assert.equal(output(directory, ["rev-parse", "HEAD"]), tip);
      assert.equal(output(directory, ["show", ":README.md"]), dirty ? "staged" : "second");
      assert.equal(readText(file), dirty ? "unstaged\n" : "second\n");
      assert.equal(status(directory), dirty ? "MM README.md" : "");
    });
  });
}

for (const file of ["extra.txt", "README.md"]) {
  test("amending excludes " + file + " but keeps the working copy", { skip: gitSkip }, () => {
    withTemporaryDirectory((directory) => {
      makeRepository(directory);
      writeFileSync(path.join(directory, file), "unwanted\n");
      writeFileSync(path.join(directory, "keep.txt"), "wanted\n");
      git(directory, ["add", "."]);
      git(directory, ["commit", "-m", "keep this message"]);
      runRecovery(directory, "panic-commit-mistake-local", { "<unwanted-file>": file });
      assert.equal(output(directory, ["diff", "--name-only", "HEAD~1", "HEAD"]), "keep.txt");
      assert.equal(output(directory, ["log", "-1", "--format=%s"]), "keep this message");
      assert.equal(readText(path.join(directory, file)), "unwanted\n");
    });
  });
}

test("amending includes a forgotten file and keeps the message", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    writeFileSync(path.join(directory, "forgotten file.txt"), "included\n");
    runRecovery(directory, "panic-forgotten-file", { "<forgotten-file>": "forgotten file.txt" });
    assert.equal(output(directory, ["show", "HEAD:forgotten file.txt"]), "included");
    assert.equal(output(directory, ["log", "-1", "--format=%s"]), "base");
    assert.equal(status(directory), "");
  });
});

test("message-only amend excludes unrelated staged changes", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    writeFileSync(path.join(directory, "README.md"), "later\n");
    git(directory, ["add", "README.md"]);
    const card = panicData.recoveries.find(card => card.id === "panic-commit-message");
    const amend = card.commands.find(step => step.command.startsWith("git commit"));
    git(directory, [...amend.command.split(" ").slice(1), "-m", "corrected"]);
    assert.equal(output(directory, ["log", "-1", "--format=%s"]), "corrected");
    assert.equal(output(directory, ["show", "HEAD:README.md"]), "base");
    assert.equal(output(directory, ["show", ":README.md"]), "later");
  });
});

test("a recently dropped stash can be found and applied by commit ID", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    const file = path.join(directory, "README.md");
    writeFileSync(file, "stashed\n");
    git(directory, ["stash", "push"]);
    const sha = output(directory, ["rev-parse", "stash"]);
    git(directory, ["stash", "drop"]);
    assert.equal(readText(file), "base\n");
    assert.ok(output(directory, ["fsck", "--no-reflogs"]).includes(sha));
    runRecovery(directory, "panic-lost-stash", { "<dangling-sha>": sha });
    assert.equal(readText(file), "stashed\n");
  });
});

test("detached HEAD commits become durable when a rescue branch is created", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    git(directory, ["switch", "--detach", "HEAD"]);
    writeFileSync(path.join(directory, "rescue.txt"), "saved\n");
    git(directory, ["add", "rescue.txt"]);
    git(directory, ["commit", "-m", "detached work"]);
    const detachedCommit = output(directory, ["rev-parse", "HEAD"]);
    git(directory, ["switch", "-c", "rescue"]);

    assert.equal(output(directory, ["branch", "--show-current"]), "rescue");
    assert.equal(output(directory, ["rev-parse", "rescue"]), detachedCommit);
  });
});

test("merge --abort restores the pre-merge branch and files after a real conflict", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    git(directory, ["switch", "-c", "feature"]);
    writeFileSync(path.join(directory, "README.md"), "feature\n");
    git(directory, ["commit", "-am", "feature edit"]);
    git(directory, ["switch", "main"]);
    writeFileSync(path.join(directory, "README.md"), "main\n");
    git(directory, ["commit", "-am", "main edit"]);
    const beforeMerge = output(directory, ["rev-parse", "HEAD"]);

    assert.notEqual(git(directory, ["merge", "feature"], { allowFailure: true }).status, 0);
    assert.match(status(directory), /^UU README\.md$/m);
    git(directory, ["merge", "--abort"]);

    assert.equal(output(directory, ["rev-parse", "HEAD"]), beforeMerge);
    assert.equal(readText(path.join(directory, "README.md")), "main\n");
    assert.equal(status(directory), "");
  });
});

test("rebase --abort restores the pre-rebase branch and files after a real conflict", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    git(directory, ["switch", "-c", "feature"]);
    writeFileSync(path.join(directory, "README.md"), "feature\n");
    git(directory, ["commit", "-am", "feature edit"]);
    const beforeRebase = output(directory, ["rev-parse", "HEAD"]);
    git(directory, ["switch", "main"]);
    writeFileSync(path.join(directory, "README.md"), "main\n");
    git(directory, ["commit", "-am", "main edit"]);
    git(directory, ["switch", "feature"]);

    assert.notEqual(git(directory, ["rebase", "main"], { allowFailure: true }).status, 0);
    git(directory, ["rebase", "--abort"]);

    assert.equal(output(directory, ["rev-parse", "HEAD"]), beforeRebase);
    assert.equal(readText(path.join(directory, "README.md")), "feature\n");
    assert.equal(status(directory), "");
  });
});

test("a deleted unmerged branch can be recreated from its former tip", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    makeRepository(directory);
    git(directory, ["switch", "-c", "feature/deleted"]);
    writeFileSync(path.join(directory, "deleted.txt"), "recover me\n");
    git(directory, ["add", "deleted.txt"]);
    git(directory, ["commit", "-m", "unmerged work"]);
    const formerTip = output(directory, ["rev-parse", "HEAD"]);
    git(directory, ["switch", "main"]);
    git(directory, ["branch", "-D", "feature/deleted"]);
    assert.match(output(directory, ["reflog"]), new RegExp(formerTip.slice(0, 7)));
    git(directory, ["branch", "feature/restored", formerTip]);

    assert.equal(output(directory, ["rev-parse", "feature/restored"]), formerTip);
    assert.equal(output(directory, ["show", "feature/restored:deleted.txt"]), "recover me");
  });
});

test("a rejected push succeeds after fetching and deliberately integrating remote work", { skip: gitSkip }, () => {
  withTemporaryDirectory((directory) => {
    const remote = path.join(directory, "remote.git");
    const seed = path.join(directory, "seed");
    const first = path.join(directory, "first");
    const second = path.join(directory, "second");
    git(directory, ["init", "--bare", "--initial-branch=main", remote]);
    git(directory, ["init", "--initial-branch=main", seed]);
    configureRepository(seed);
    writeFileSync(path.join(seed, "README.md"), "base\n");
    git(seed, ["add", "README.md"]);
    git(seed, ["commit", "-m", "base"]);
    git(seed, ["remote", "add", "origin", remote]);
    git(seed, ["push", "-u", "origin", "main"]);
    execFileSync(gitExecutable, ["clone", "-b", "main", remote, first], { encoding: "utf8" });
    execFileSync(gitExecutable, ["clone", "-b", "main", remote, second], { encoding: "utf8" });
    configureRepository(first);
    configureRepository(second);

    writeFileSync(path.join(first, "first.txt"), "remote work\n");
    git(first, ["add", "first.txt"]);
    git(first, ["commit", "-m", "first push"]);
    git(first, ["push"]);
    writeFileSync(path.join(second, "second.txt"), "local work\n");
    git(second, ["add", "second.txt"]);
    git(second, ["commit", "-m", "second push"]);

    assert.notEqual(git(second, ["push"], { allowFailure: true }).status, 0);
    git(second, ["fetch", "origin"]);
    git(second, ["merge", "origin/main"]);
    git(second, ["push"]);

    assert.match(output(second, ["log", "origin/main", "--oneline"]), /first push/);
    assert.match(output(second, ["log", "origin/main", "--oneline"]), /second push/);
  });
});

for (const older of [true, false]) {
  test(`local file recovery ${older ? "identifies older history" : "removes only the new file from HEAD"}`, { skip: gitSkip }, () => {
    withTemporaryDirectory(directory => {
      makeRepository(directory);
      const file = "sample.env";
      writeFileSync(path.join(directory, file), "dummy");
      writeFileSync(path.join(directory, "README.md"), "keep");
      git(directory, ["add", "."]);
      git(directory, ["commit", "-m", "add files"]);
      if (older) git(directory, ["commit", "--allow-empty", "-m", "later"]);
      const { commands } = panicData.recoveries.find(card => card.id === "panic-secret-local");
      const inspect = step => output(directory, step.command.split(" ").slice(1).map(arg => arg === "<file>" ? file : arg));
      assert.equal(inspect(commands[1]) === inspect(commands[2]), !older);
      if (older) return;
      runRecovery(directory, "panic-secret-local", { "<file>": file });
      assert.equal(inspect(commands.at(-1)), "");
      assert.equal(readText(path.join(directory, file)), "dummy");
      assert.equal(output(directory, ["show", "HEAD:README.md"]), "keep");
    });
  });
}

test("wrong-branch preflight reveals unrelated staged files before resetting", { skip: gitSkip }, () => {
  withTemporaryDirectory(directory => {
    makeRepository(directory);
    git(directory, ["switch", "-c", "wrong"]);
    git(directory, ["commit", "--allow-empty", "-m", "move"]);
    writeFileSync(path.join(directory, "unrelated.txt"), "keep separate");
    git(directory, ["add", "unrelated.txt"]);
    const card = panicData.recoveries.find(card => card.id === "panic-wrong-branch-local");
    assert.match(output(directory, card.commands[0].command.split(" ").slice(1)), /unrelated\.txt/);
    assert.match(card.diagnosis, /Stop if you have unfinished work/);
  });
});
