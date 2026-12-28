(() => {
  const panel = document.querySelector("#practice");
  const onBranchMap = panel.dataset.map === "branch";
  const lessons = window.gitPracticeData;
  const { answer, branchProgress } = window.gitPractice;
  let index = lessons.findIndex(lesson => Boolean(lesson.sandbox) === onBranchMap);
  let step = 0;
  let startGraph;

  panel.insertAdjacentHTML("beforeend", `
    <div class="practice-body">
      <nav aria-label="Practice exercises"></nav>
      <div class="practice-task">
        <div>
          <strong class="practice-count"></strong>
          <p class="practice-goal"></p>
          <button type="button" class="practice-reset">${onBranchMap ? "Restart exercise and keep graph" : "Start over"}</button>
          ${onBranchMap ? "<p>For a fresh graph, use Reset in Actions before restarting the exercise.</p>" : ""}
        </div>
        <div>
          <p class="practice-feedback" role="status"></p>
          <h3 tabindex="-1"></h3>
          <div class="practice-actions"></div>
          <details class="practice-hint"><summary>Show hint</summary><p></p></details>
        </div>
      </div>
    </div>
  `);
  const find = selector => panel.querySelector(selector);
  const heading = find("h3");
  const actions = find(".practice-actions");
  const hint = find(".practice-hint");
  const message = find(".practice-feedback");

  lessons.forEach((lesson, i) => {
    const link = document.createElement("a");
    link.textContent = `${i + 1}. ${lesson.title}`;
    link.href = lesson.sandbox ? "branch-map.html#practice" : `index.html#practice-${i + 1}`;
    if (Boolean(lesson.sandbox) === onBranchMap) {
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        if (index !== i) restart(i);
        heading.focus();
      });
    }
    find("nav").append(link);
  });

  function button(label, handler) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.addEventListener("click", handler);
    actions.append(element);
  }

  function commandText(id) {
    const extra = { status: "git status", diff: "git diff", "diff-staged": "git diff --staged" };
    const template = extra[id] || commandById(id).command;
    return template.replace("<file>", lessons[index].file)
      .replace('"message"', '"Update README"');
  }

  function choose(choiceIndex) {
    const result = answer(lessons[index], step, choiceIndex);
    if (!result.command) {
      message.textContent = result.feedback + " Try again.";
      return;
    }
    const command = commandById(result.command);
    const zone = command?.from || (result.command === "status" ? "workspace" : "staging");
    focusPracticeCommand(zone, command?.id);
    step = result.step;
    render(`${commandText(result.command)} — ${result.feedback}`);
    heading.focus({ preventScroll: true });
  }

  function render(feedback, switchTo) {
    const lesson = lessons[index];
    const task = lesson.steps[step];
    find("nav").querySelectorAll("a").forEach((link, i) => {
      link.setAttribute("aria-current", i === index ? "step" : "false");
    });
    find(".practice-count").textContent = task ? `Step ${step + 1} of ${lesson.steps.length}` : "Exercise complete";
    find(".practice-goal").textContent = task ? lesson.goal : lesson.recap;
    message.textContent = feedback;
    heading.textContent = task?.question || "You did it!";
    actions.replaceChildren();
    hint.open = false;
    hint.hidden = !task;
    find(".practice-hint p").textContent = task?.hint || "";
    if (!task) {
      const next = find("nav").children[index + 1];
      if (next) button("Next exercise", () => next.click());
    } else if (onBranchMap) {
      if (switchTo) button(`Switch to ${switchTo}`, () => selectBranch(switchTo));
      else button(step ? "Go to commit" : "Go to branch name", () => {
        document.querySelector(step ? "#commit-message" : "#branch-name").focus();
      });
    } else {
      task.choices.forEach((choice, i) => button(commandText(choice.id), () => choose(i)));
    }
  }

  function restart(i) {
    index = i;
    step = 0;
    if (onBranchMap) startGraph = cloneState(state);
    render("");
  }

  find(".practice-reset").addEventListener("click", () => restart(index));
  if (onBranchMap) {
    document.addEventListener("branch-map-change", () => {
      if (!startGraph) return;
      const progress = branchProgress(startGraph, state);
      const previous = step;
      step = progress.step;
      const advanced = progress.step > previous;
      render(progress.feedback, progress.switchTo);
      if (advanced && panel.open) heading.focus();
    });
    panel.addEventListener("toggle", () => {
      if (panel.open && !startGraph) restart(index);
    });
  } else {
    restart(location.hash === "#practice-2" ? 1 : 0);
  }
  window.addEventListener("popstate", () => {
    if (!onBranchMap) {
      const target = location.hash === "#practice-2" ? 1 : 0;
      if (target !== index) restart(target);
    }
    if (location.hash.startsWith("#practice")) {
      panel.open = true;
      heading.focus();
    }
  });
  if (location.hash.startsWith("#practice")) {
    panel.open = true;
    panel.scrollIntoView();
  }
})();
