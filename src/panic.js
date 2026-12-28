(() => {
  const data = window.panicData;
  if (!data) {
    return;
  }

  const treeRoot = document.querySelector("#panic-tree");
  const resetButton = document.querySelector("#panic-tree-reset");
  const cardList = document.querySelector("#panic-cards");
  const stubMessage = document.querySelector("#panic-stub-message");

  if (!treeRoot || !cardList) {
    return;
  }

  const REVERSIBILITY_LABEL = {
    safe: "Reversible",
    caution: "Reversible with care",
    danger: "Partly reversible"
  };

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll("\"", "&quot;")
      .replaceAll("'", "&#39;");
  }

  function renderStep(step) {
    if (step.heading) {
      return `<li class="panic-command-heading"><strong>${escapeHtml(step.heading)}</strong></li>`;
    }
    const fields = step.command.match(/<[^>]+>/g);
    const action = fields ? "Copy template" : "Copy";
    return `<li>
      <p>${escapeHtml(step.note)}</p>
      ${fields ? `<p>Replace each placeholder, including its angle brackets, with your own value: ${escapeHtml(fields.join(", "))}.</p>` : ""}
      <div class="panic-command-row">
        <code>${escapeHtml(step.command)}</code>
        <button class="copy-button" type="button" aria-label="${action} ${escapeHtml(step.command)}">${action}</button>
        <span role="status"></span>
      </div>
    </li>`;
  }

  function recoveryMarkup(recovery) {
    return `
      <details name="recovery" class="panic-card" id="${escapeHtml(recovery.id)}" data-recovery-id="${escapeHtml(recovery.id)}">
        <summary class="panic-card-header">
          <span class="recommendation" hidden>Recommended for your answers</span>
          <strong>${escapeHtml(recovery.title)}</strong>
          <span class="panic-badge panic-badge-${escapeHtml(recovery.reversibility)}">${escapeHtml(REVERSIBILITY_LABEL[recovery.reversibility] || recovery.reversibility)}</span>
        </summary>
        <p class="panic-diagnosis"><strong>What happened.</strong> ${escapeHtml(recovery.diagnosis)}</p>
        <div class="panic-section">
          <h4>Fix it</h4>
          <ol class="panic-commands">
            ${recovery.commands.map(renderStep).join("")}
          </ol>
        </div>
        <div class="panic-section">
          <h4>Why this works</h4>
          <p>${escapeHtml(recovery.whyItWorks)}</p>
        </div>
        <div class="panic-section panic-avoid">
          <h4>Avoid next time</h4>
          <p>${escapeHtml(recovery.avoidNextTime)}</p>
        </div>
        <a href="#panic-tree">Review your answers</a>
      </details>
    `;
  }

  function renderCards() {
    const groups = new Map();
    for (const card of data.recoveries) {
      if (!groups.has(card.group)) groups.set(card.group, []);
      groups.get(card.group).push(card);
    }
    cardList.innerHTML = [...groups].map(([title, cards]) =>
      `<h3>${escapeHtml(title)}</h3>${cards.map(recoveryMarkup).join("")}`
    ).join("");

    cardList.querySelectorAll(".copy-button").forEach((button) => {
      button.addEventListener("click", () => window.copyGitText(button, button.previousElementSibling.textContent));
    });
  }

  function reveal(element) {
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "start" });
  }

  function clearRecommendation() {
    const previous = cardList.querySelector(".is-recommended");
    if (!previous) return;
    previous.classList.remove("is-recommended");
    previous.querySelector(".recommendation").hidden = true;
    previous.open = false;
  }

  function recommend(recoveryId) {
    const card = document.getElementById(recoveryId);
    card.classList.add("is-recommended");
    card.querySelector(".recommendation").hidden = false;
    card.open = true;
    reveal(card.querySelector("summary"));
  }

  function renderStub() {
    if (!stubMessage) {
      return;
    }
    stubMessage.hidden = false;
    stubMessage.tabIndex = -1;
    reveal(stubMessage);
  }

  function hideStub() {
    if (stubMessage) {
      stubMessage.hidden = true;
    }
  }

  function buildQuestion(question, options, depth) {
    const wrapper = document.createElement("div");
    wrapper.className = "panic-question";
    wrapper.dataset.depth = String(depth);
    wrapper.innerHTML = `
      <p tabindex="-1" class="panic-question-text">${escapeHtml(question)}</p>
      <div class="panic-options" role="group" aria-label="${escapeHtml(question)}"></div>
    `;
    const buttonsHost = wrapper.querySelector(".panic-options");
    options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "panic-option";
      button.textContent = option.label;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => handleAnswer(option, wrapper, depth));
      buttonsHost.append(button);
    });
    return wrapper;
  }

  function clearBelow(depth) {
    treeRoot.querySelectorAll(".panic-question").forEach((node) => {
      if (Number(node.dataset.depth) > depth) {
        node.remove();
      }
    });
    clearRecommendation();
    hideStub();
  }

  function markSelected(questionEl, option) {
    questionEl.querySelectorAll(".panic-option").forEach((button) => {
      const selected = button.textContent === option.label;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function handleAnswer(option, questionEl, depth) {
    clearBelow(depth);
    markSelected(questionEl, option);

    if (option.recoveryId) {
      recommend(option.recoveryId);
      return;
    }
    if (option.stub) {
      renderStub();
      return;
    }
    if (option.options && option.nextQuestion) {
      const next = buildQuestion(option.nextQuestion, option.options, depth + 1);
      treeRoot.append(next);
      reveal(next.querySelector(".panic-question-text"));
    }
  }

  function resetTree() {
    clearRecommendation();
    treeRoot.innerHTML = "";
    hideStub();
    const root = buildQuestion(data.tree.rootQuestion, data.tree.rootOptions, 0);
    treeRoot.append(root);
  }

  if (resetButton) {
    resetButton.addEventListener("click", () => {
      resetTree();
      reveal(treeRoot.querySelector(".panic-question-text"));
    });
  }

  renderCards();
  resetTree();
})();

// Theme switcher (kept here so the page CSP can forbid inline scripts).
(() => {
  const themeButtons = document.querySelectorAll("[data-theme-choice]");
  if (!themeButtons.length) return;
  const STORAGE_KEY = "git-map-theme";
  function apply(choice) {
    const next = ["light", "dark", "system"].includes(choice) ? choice : "system";
    document.documentElement.dataset.theme = next;
    themeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.themeChoice === next));
    });
    try { localStorage.setItem(STORAGE_KEY, next); } catch {}
  }
  let initial = "system";
  try { initial = localStorage.getItem(STORAGE_KEY) || "system"; } catch {}
  apply(initial);
  themeButtons.forEach((button) => {
    button.addEventListener("click", () => apply(button.dataset.themeChoice));
  });
})();
