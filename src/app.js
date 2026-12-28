const {
  zones,
  mainPathCommandIds,
  workspaceFocusedCommandIds,
  commands,
  toolCommands,
  statusScenarios,
  sampleStatusOutput,
  commandJourneys
} = window.gitMapData;

const flowStartY = 288;
const lifelineStartY = 270;
const rowGap = 32;
let currentMapHeight = 560;

const map = document.querySelector(".git-map");
const mapShell = document.querySelector(".map-shell");
const svg = document.querySelector(".flow-layer");
const mapJumps = document.querySelector(".map-jumps");
const lifelineLabels = document.querySelector(".lifeline-labels");
renderMapAreas();
const zoneEls = [...document.querySelectorAll(".zone")];
const mapJumpButtons = [...document.querySelectorAll("[data-jump-zone]")];
const commandList = document.querySelector("#command-list");
const commandTitle = document.querySelector("#command-title");
const commandHelp = document.querySelector("#command-help");
const commandSpotlight = document.querySelector("#command-spotlight");
const modeNote = document.querySelector("#mode-note");
const areaSummary = document.querySelector("#area-summary");
const toolSection = document.querySelector("#tool-section");
const toolTitle = document.querySelector("#tool-title");
const toolList = document.querySelector("#tool-list");
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const riskButtons = [...document.querySelectorAll("[data-risk-filter]")];
const themeButtons = [...document.querySelectorAll("[data-theme-choice]")];
const statusHelperChoice = document.querySelector("#status-helper-choice");
const statusHelperResult = document.querySelector("#status-helper-result");
const statusPaste = document.querySelector("#status-paste");
const analyzeStatusButton = document.querySelector("#analyze-status");
const loadStatusSampleButton = document.querySelector("#load-status-sample");
const clearStatusButton = document.querySelector("#clear-status");
const statusAnalysis = document.querySelector("#status-analysis");
const journeyMap = document.querySelector("#journey-map");
const phoneRoutes = document.querySelector(".phone-routes");
const journeyChoice = document.querySelector("#journey-choice");
const journeyCurrent = document.querySelector("#journey-current");
const journeySteps = document.querySelector("#journey-steps");
const journeyReceipt = document.querySelector("#journey-receipt");
const journeyPrevButton = document.querySelector("#journey-prev");
const journeyNextButton = document.querySelector("#journey-next");
const themeStorageKey = "git-map-theme";
const legacyThemeStorageKey = "git-helper-theme";
let selectedZone = null;
let pinnedZone = null;
let displayMode = "focused";
let riskFilter = "safe";
let pinnedCommandId = null;
let activeJourneyId = commandJourneys[0]?.id || null;
let activeJourneyStep = 0;

function setTheme(theme) {
  const nextTheme = ["light", "dark", "system"].includes(theme) ? theme : "system";
  document.documentElement.dataset.theme = nextTheme;
  themeButtons.forEach((item) => {
    item.setAttribute("aria-pressed", String(item.dataset.themeChoice === nextTheme));
  });
  try {
    window.localStorage.setItem(themeStorageKey, nextTheme);
  } catch {
    // Ignore storage failures; the visual theme still changes for this page view.
  }
}

function initialTheme() {
  try {
    return window.localStorage.getItem(themeStorageKey)
      || window.localStorage.getItem(legacyThemeStorageKey)
      || "system";
  } catch {
    return "system";
  }
}

function commandLabel(command) {
  return command
    .replace(" <file>", "")
    .replace(" <branch>", "")
    .replace(" <commit>", "")
    .replace(" <name>", "")
    .replace(" <url>", "")
    .replace(" -m \"message\"", "");
}

function renderMapAreas() {
  const zoneEntries = Object.entries(zones);
  mapJumps.innerHTML = zoneEntries.map(([key, zone]) => `
    <button class="map-jump" type="button" data-jump-zone="${escapeHtml(key)}" aria-label="Show ${escapeHtml(zone.label)}" style="--jump-color: ${escapeHtml(zone.color)}">${escapeHtml(zone.label.replace("Local Workspace", "Workspace").replace(" Area", "").replace(" Repo", ""))}</button>
  `).join("");
  lifelineLabels.innerHTML = zoneEntries
    .map(([, zone]) => `<span>${escapeHtml(zone.label)}</span>`)
    .join("");
  map.insertAdjacentHTML("beforeend", zoneEntries.map(([key, zone]) => `
    <article class="zone" tabindex="0" data-zone="${escapeHtml(key)}" style="--zone-color: ${escapeHtml(zone.color)}">
      <div class="zone-topline">
        <div class="zone-icon" aria-hidden="true">${escapeHtml(zone.icon)}</div>
        <div class="zone-scene place-${escapeHtml(zone.placeType || key)}" aria-hidden="true">
          <span class="place-shape"></span>
          <span>${escapeHtml(zone.place || zone.label)}</span>
        </div>
      </div>
      <div>
        <h2>${escapeHtml(zone.label)}</h2>
        <p>${escapeHtml(zone.description)}</p>
      </div>
      <code>${escapeHtml(zone.command)}</code>
    </article>
  `).join(""));
}

function createSvgElement(name, attributes = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

function ribbonPoints(startX, endX, y, height, headSize) {
  const half = height / 2;
  const direction = endX >= startX ? 1 : -1;
  if (direction > 0) {
    const neckX = Math.max(startX + 20, endX - headSize);
    return `${startX},${y - half} ${neckX},${y - half} ${endX},${y} ${neckX},${y + half} ${startX},${y + half}`;
  }
  const neckX = Math.min(startX - 20, endX + headSize);
  return `${startX},${y - half} ${neckX},${y - half} ${endX},${y} ${neckX},${y + half} ${startX},${y + half}`;
}

function loopGeometry(zone, y) {
  const edgePadding = 46;
  const minX = edgePadding;
  const maxX = 1400 - edgePadding;
  const width = 180;
  let startX = zone.x - width - 16;
  let endX = zone.x - 16;
  if (startX < minX) {
    startX = zone.x + 16;
    endX = startX + width;
  }
  if (endX > maxX) {
    endX = maxX;
    startX = endX - width;
  }
  return {
    startX,
    endX,
    labelX: (startX + endX) / 2,
    labelY: y + 4
  };
}

function isDailyPathCommand(item) {
  return mainPathCommandIds.has(item.id);
}

function isRiskyCommand(item) {
  return item.risk === "danger";
}

function applyRiskFilter(items) {
  if (riskFilter === "all") {
    return items;
  }
  return items.filter((item) => !isRiskyCommand(item));
}

function isRiskyCommandText(command) {
  const mapCommand = commands.find((item) => item.command === command);
  if (mapCommand) {
    return isRiskyCommand(mapCommand);
  }
  return Object.values(toolCommands)
    .flat()
    .some((tool) => tool.command === command && tool.caution);
}

function commandById(commandId) {
  return commands.find((item) => item.id === commandId);
}

function updateMapMetrics(commandCount) {
  const height = displayMode === "all"
    ? Math.max(735, flowStartY + Math.max(commandCount, 1) * rowGap + 104)
    : Math.max(470, flowStartY + Math.max(commandCount, 1) * rowGap + 104);
  currentMapHeight = height;
  map.style.setProperty("--map-height", `${height}px`);
  map.style.setProperty("--map-bottom", `${Math.max(170, height - 252)}px`);
  svg.setAttribute("viewBox", `0 0 1400 ${height}`);
  document.querySelectorAll("[data-lifeline]").forEach((group) => {
    const line = group.querySelector(".lifeline-line");
    if (line) {
      line.setAttribute("y1", lifelineStartY);
      line.setAttribute("y2", height - 78);
    }
  });
}

function centerZoneInMap(zoneKey) {
  const zone = map.querySelector(`[data-zone="${zoneKey}"]`);
  if (!zone || !mapShell || mapShell.scrollWidth <= mapShell.clientWidth) {
    return;
  }

  const targetLeft = zone.offsetLeft + zone.offsetWidth / 2 - mapShell.clientWidth / 2;
  mapShell.scrollTo({
    left: Math.max(0, targetLeft),
    behavior: "smooth"
  });
}

function updateMapJumps() {
  mapJumpButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.jumpZone === selectedZone));
  });
}

function drawLifelines() {
  Object.entries(zones).forEach(([key, zone]) => {
    const group = createSvgElement("g", { "data-lifeline": key, "aria-hidden": "true" });
    const line = createSvgElement("line", {
      x1: zone.x,
      x2: zone.x,
      y1: lifelineStartY,
      y2: currentMapHeight - 78,
      stroke: zone.color,
      "stroke-width": 1.8,
      "stroke-dasharray": "3 9",
      "stroke-linecap": "round"
    });
    const cap = createSvgElement("circle", {
      cx: zone.x,
      cy: lifelineStartY,
      r: 5,
      fill: zone.color
    });
    line.classList.add("lifeline", "lifeline-line");
    cap.classList.add("lifeline");
    group.append(line, cap);
    svg.append(group);
  });
}

function drawFlows(items) {
  svg.querySelectorAll(".command-flow").forEach((group) => group.remove());
  items.forEach((item, index) => {
    const y = flowStartY + index * rowGap;
    const from = zones[item.from];
    const to = zones[item.to];
    const isLoop = item.from === item.to;
    const direction = to.x >= from.x ? 1 : -1;
    const loop = isLoop ? loopGeometry(from, y) : null;
    const startX = loop ? loop.startX : from.x + direction * 14;
    const endX = loop ? loop.endX : to.x - direction * 18;
    const text = item.label || commandLabel(item.command);
    const ribbonHeight = 24;
    const arrowHead = 24;
    const labelX = loop ? loop.labelX : (from.x + to.x) / 2;
    const labelY = loop ? loop.labelY : y + 4;
    const group = createSvgElement("g");
    group.classList.add("command-flow");
    group.classList.toggle("is-daily-path", isDailyPathCommand(item));
    group.dataset.commandId = item.id;
    group.setAttribute("tabindex", "0");
    group.setAttribute("role", "button");
    group.setAttribute("aria-label", `${item.command}: ${item.title}`);

    const connectorStart = createSvgElement("line", {
      x1: from.x,
      x2: from.x,
      y1: y - 5,
      y2: y + 5,
      stroke: item.color,
      "stroke-width": 2.5,
      "stroke-linecap": "round"
    });
    connectorStart.style.setProperty("--path-length", "10");
    const connectorEnd = createSvgElement("line", {
      x1: to.x,
      x2: to.x,
      y1: y - 5,
      y2: y + 5,
      stroke: item.color,
      "stroke-width": 2.5,
      "stroke-linecap": "round"
    });
    connectorEnd.style.setProperty("--path-length", "10");
    const ribbon = createSvgElement("polygon", {
      points: ribbonPoints(startX, endX, y, ribbonHeight, arrowHead),
      fill: item.color
    });
    connectorStart.classList.add("flow-line");
    connectorEnd.classList.add("flow-line");
    ribbon.classList.add("flow-ribbon");
    ribbon.classList.toggle("is-danger", item.risk === "danger");

    const label = createSvgElement("text", {
      x: labelX,
      y: labelY,
      "text-anchor": "middle"
    });
    label.classList.add("flow-label");
    label.classList.toggle("is-danger", item.risk === "danger");
    label.textContent = text;
    const markerX = startX + direction * 28;
    const dailyMarker = createSvgElement("circle", {
      cx: markerX,
      cy: y,
      r: 8
    });
    const dailyMarkerText = createSvgElement("text", {
      x: markerX,
      y: y + 3,
      "text-anchor": "middle"
    });
    dailyMarker.classList.add("flow-daily-marker");
    dailyMarkerText.classList.add("flow-daily-marker-text");
    dailyMarkerText.textContent = "D";

    group.addEventListener("mouseenter", () => setActiveCommand(item.id));
    group.addEventListener("mouseleave", () => setActiveCommand(null));
    group.addEventListener("focus", () => setActiveCommand(item.id));
    group.addEventListener("blur", () => setActiveCommand(null));
    group.addEventListener("click", () => selectCommand(item.id, { origin: group }));
    group.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectCommand(item.id, { origin: group });
      }
    });

    group.append(connectorStart);
    if (!isLoop) {
      group.append(connectorEnd);
    }
    group.append(ribbon, label);
    if (isDailyPathCommand(item)) {
      group.append(dailyMarker, dailyMarkerText);
    }
    for (const child of group.children) child.setAttribute("aria-hidden", "true");
    svg.append(group);
  });
}

function renderPhoneRoutes(items) {
  const zone = zones[selectedZone];
  phoneRoutes.innerHTML = zone ? `<p>${escapeHtml(zone.description)}</p>` : "";
  for (const item of items) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.commandId = item.id;
    button.style.setProperty("--route", item.color);
    button.innerHTML = `<strong>${escapeHtml(zones[item.from].label)} → ${escapeHtml(zones[item.to].label)}</strong>
      <code>${escapeHtml(item.label || commandLabel(item.command))}</code>
      ${isDailyPathCommand(item) ? '<b aria-label="Daily path">D</b>' : ""}
      ${item.caution ? `<span>${escapeHtml(item.caution)}</span>` : ""}`;
    button.addEventListener("click", () => selectCommand(item.id, { origin: button }));
    phoneRoutes.append(button);
  }
}

function visibleCommands() {
  let items;
  if (displayMode === "all") {
    items = commands;
  } else if (!selectedZone) {
    return [];
  } else if (selectedZone === "workspace") {
    const daily = [...mainPathCommandIds].map(commandById);
    const others = commands.filter(item => workspaceFocusedCommandIds.has(item.id) && !isDailyPathCommand(item));
    items = [...daily, ...others];
  } else {
    items = commands.filter((item) => item.zones.includes(selectedZone));
  }
  return applyRiskFilter(items);
}

function renderSpotlight(items, commandId) {
  if (!items.length) {
    commandSpotlight.hidden = true;
    commandSpotlight.innerHTML = "";
    return;
  }

  const spotlightId = pinnedCommandId || commandId;
  const item = items.find((candidate) => candidate.id === spotlightId)
    || items.find((candidate) => isDailyPathCommand(candidate))
    || items[0];
  if (!commandSpotlight.hidden && commandSpotlight.dataset.commandId === item.id) return;
  commandSpotlight.dataset.commandId = item.id;
  commandSpotlight.hidden = false;
  commandSpotlight.style.setProperty("--spot-color", item.color);
  commandSpotlight.innerHTML = spotlightMarkup(item);
  commandSpotlight.querySelector("[data-spotlight-copy]").addEventListener("click", (event) => {
    window.copyGitText(event.currentTarget, item.command);
  });
}

function setActiveCommand(commandId) {
  const activeCommandId = pinnedCommandId || commandId;
  document.querySelectorAll(".phone-routes button[data-command-id], .command-flow").forEach(el => {
    el.setAttribute("aria-pressed", String(el.dataset.commandId === pinnedCommandId));
  });
  const command = activeCommandId ? commands.find((item) => item.id === activeCommandId) : null;
  document.querySelectorAll(".command-flow, .flow-line, .flow-ribbon, .flow-label, .command-card").forEach((el) => {
    const isActive = Boolean(activeCommandId)
      && (el.dataset.commandId === activeCommandId || el.closest(`[data-command-id="${activeCommandId}"]`));
    el.classList.toggle("is-active", isActive);
  });
  document.querySelectorAll("[data-lifeline]").forEach((group) => {
    const active = command && [command.from, command.to].includes(group.dataset.lifeline);
    group.querySelectorAll(".lifeline").forEach((el) => el.classList.toggle("is-active", active));
  });
  zoneEls.forEach((el) => {
    el.classList.toggle("is-command-active", Boolean(command) && [command.from, command.to].includes(el.dataset.zone));
  });
  renderSpotlight(visibleCommands(), activeCommandId);
}

function addReturnLink(container, origin, label) {
  const back = document.createElement("button");
  back.type = "button";
  back.className = "return-link";
  back.textContent = label;
  back.addEventListener("click", event => {
    event.stopPropagation();
    origin.focus({ preventScroll: true });
    origin.scrollIntoView({ block: "center" });
    back.remove();
  });
  container.append(back);
  return back;
}

function selectCommand(commandId, options = {}) {
  pinnedCommandId = commandId;
  document.querySelectorAll(".return-link").forEach(link => link.remove());
  setActiveCommand(commandId);
  if (options.scroll === false) {
    return;
  }
  const card = commandList.querySelector(`[data-command-id="${commandId}"]`);
  if (card) {
    if (options.origin) {
      addReturnLink(card, options.origin, "Back to " + (options.origin.dataset.commandId ? "map" : "status"));
    }
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: "center" });
    card.classList.remove("is-just-focused");
    void card.offsetWidth;
    card.classList.add("is-just-focused");
    card.addEventListener("animationend", () => card.classList.remove("is-just-focused"), { once: true });
  }
}

function renderCommands() {
  const items = visibleCommands();
  commandList.innerHTML = "";
  commandHelp.hidden = items.length > 0;
  commandTitle.textContent = displayMode === "all" ? "Everything Git flows" : selectedZone ? `${zones[selectedZone].label} commands` : "Hover an area";
  renderSummary();
  renderSpotlight(items);

  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "command-card";
    li.classList.toggle("is-daily-path", isDailyPathCommand(item));
    li.classList.toggle("is-danger", item.risk === "danger");
    li.tabIndex = 0;
    li.dataset.commandId = item.id;
    li.style.setProperty("--cmd-color", item.color);
    li.innerHTML = `
      <div class="command-card-header">
        <strong>${escapeHtml(item.title)}</strong>
        ${isDailyPathCommand(item) ? '<span class="badge badge-daily">Daily path</span>' : ""}
        ${item.caution ? `<span class="badge">${escapeHtml(item.caution)}</span>` : ""}
      </div>
      <div class="command-row">
        <code>${escapeHtml(item.command)}</code>
        ${commandCopyMarkup(item.command)}
      </div>
      <p>${escapeHtml(item.note)}</p>
      ${renderCommandGuide(item)}
    `;
    li.querySelector(".copy-button").addEventListener("click", (event) => {
      event.stopPropagation();
      window.copyGitText(event.currentTarget, item.command);
    });
    li.addEventListener("mouseenter", () => setActiveCommand(item.id));
    li.addEventListener("focus", () => setActiveCommand(item.id));
    li.addEventListener("mouseleave", () => setActiveCommand(null));
    li.addEventListener("blur", () => setActiveCommand(null));
    li.addEventListener("keydown", (event) => {
      if (event.target === li && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        selectCommand(item.id);
      }
    });
    li.addEventListener("click", (event) => {
      if (!event.target.closest("details")) selectCommand(item.id);
    });
    commandList.append(li);
  });
  renderTools();
}

function renderSummary() {
  if (displayMode === "all") {
    modeNote.hidden = false;
    modeNote.innerHTML = "<strong>Everything mode:</strong> use this as a map, not a step-by-step workflow. Hover or click a command pill to connect it with the detail card below.";
    areaSummary.hidden = true;
    areaSummary.textContent = "";
    return;
  }

  modeNote.hidden = true;
  modeNote.textContent = "";
  if (!selectedZone) {
    areaSummary.hidden = true;
    areaSummary.textContent = "";
    return;
  }

  const zone = zones[selectedZone];
  let next = escapeHtml(zone.next);
  zone.nextCommands.forEach((command) => {
    next = next.replace(escapeHtml(command), `<code>${escapeHtml(command)}</code>`);
  });
  areaSummary.hidden = false;
  areaSummary.innerHTML = `<strong>${escapeHtml(zone.label)}:</strong> ${escapeHtml(zone.summary)}<br>${next}`;
}

function renderTools() {
  const key = displayMode === "all" ? "all" : selectedZone;
  const tools = key
    ? (toolCommands[key] || []).filter((tool) => riskFilter === "all" || !tool.caution)
    : [];
  toolSection.hidden = tools.length === 0;
  toolList.innerHTML = "";
  if (!tools.length) {
    return;
  }
  toolTitle.textContent = displayMode === "all" ? "Useful checks before changing anything" : `${zones[selectedZone].label} checks`;
  tools.forEach((tool) => {
    const li = document.createElement("li");
    li.className = "tool-card";
    li.classList.toggle("is-danger", Boolean(tool.caution));
    li.innerHTML = `
      <code>${escapeHtml(tool.command)}</code>
      ${tool.caution ? `<span class="badge">Use carefully</span>` : ""}
      <p>${escapeHtml(tool.note)}</p>
    `;
    toolList.append(li);
  });
}

function renderStatusHelperOptions() {
  if (!statusHelperChoice || !statusHelperResult) {
    return;
  }
  statusHelperChoice.innerHTML = statusScenarios.map((scenario) => `
    <option value="${escapeHtml(scenario.id)}">${escapeHtml(scenario.label)}</option>
  `).join("");
  renderStatusHelper();
}

function currentStatusScenario() {
  return statusScenarios.find((scenario) => scenario.id === statusHelperChoice.value)
    || statusScenarios[0];
}

function renderStatusHelper() {
  const scenario = currentStatusScenario();
  if (!scenario) {
    statusHelperResult.innerHTML = "";
    return;
  }
  const targetCommand = commands.find((item) => item.id === scenario.commandId);
  const targetLabel = targetCommand ? commandLabel(targetCommand.command) : zones[scenario.zone].label;
  const nextCommands = scenario.next.filter((command) => riskFilter === "all" || !isRiskyCommandText(command));
  const hiddenRiskyCount = scenario.next.length - nextCommands.length;
  statusHelperResult.innerHTML = `
    <p>${escapeHtml(scenario.summary)}</p>
    <div class="status-helper-groups">
      <div>
        <span>Check</span>
        ${scenario.checks.map((command) => `<code>${escapeHtml(command)}</code>`).join("")}
      </div>
      <div>
        <span>Next</span>
        ${nextCommands.map((command) => `<code>${escapeHtml(command)}</code>`).join("")}
      </div>
    </div>
    ${hiddenRiskyCount ? `<small>${hiddenRiskyCount} risky option${hiddenRiskyCount === 1 ? "" : "s"} hidden.</small>` : ""}
    <button class="status-helper-action" type="button" data-status-helper-target>Show ${escapeHtml(targetLabel)}</button>
  `;
  statusHelperResult.querySelector("[data-status-helper-target]").addEventListener("click", (event) => {
    focusStatusScenario(scenario, { origin: event.currentTarget });
  });
}

function focusPracticeCommand(zone, commandId) {
  pinnedCommandId = null;
  focusStatusScenario({ zone, commandId }, { scroll: false });
}

function focusStatusScenario(scenario, options = {}) {
  const zone = commandById(scenario.commandId)?.zones.includes("stash") ? "stash" : scenario.zone;
  centerZoneInMap(zone);
  selectZone(zone, { pin: true, force: true });
  if (scenario.commandId && visibleCommands().some((item) => item.id === scenario.commandId)) {
    selectCommand(scenario.commandId, options);
  }
}

function filteredNextCommands(scenario) {
  return scenario.next.filter((command) => riskFilter === "all" || !isRiskyCommandText(command));
}

function renderCommandPills(commandItems) {
  return commandItems.map((command) => `<code>${escapeHtml(command)}</code>`).join("");
}

function renderStatusAnalysis(matches, hasInput = Boolean(statusPaste?.value.trim())) {
  if (!statusAnalysis) {
    return;
  }
  if (!hasInput) {
    statusAnalysis.innerHTML = `
      <div class="status-analysis-empty">
        <strong>No status pasted yet</strong>
        <p>Paste the output from <code>git status</code> to get a route through the map.</p>
      </div>
    `;
    return;
  }
  if (!matches.length) {
    statusAnalysis.innerHTML = `
      <div class="status-analysis-empty">
        <strong>No clear match</strong>
        <p>The parser looks for clean, staged, unstaged, untracked, ahead, behind, diverged, and conflict states. Run <code>git status</code> again and paste the full output.</p>
      </div>
    `;
    return;
  }

  const [primary, ...secondary] = matches;
  const scenario = primary.scenario;
  const nextCommands = filteredNextCommands(scenario);
  const hiddenRiskyCount = scenario.next.length - nextCommands.length;
  statusAnalysis.innerHTML = `
    <div class="status-analysis-card">
      <span class="analysis-kicker">Primary state</span>
      <strong>${escapeHtml(scenario.label)}</strong>
      <p>${escapeHtml(scenario.summary)}</p>
      <div class="status-helper-groups">
        <div>
          <span>Check</span>
          ${renderCommandPills(scenario.checks)}
        </div>
        <div>
          <span>Next</span>
          ${renderCommandPills(nextCommands)}
        </div>
      </div>
      ${hiddenRiskyCount ? `<small>${hiddenRiskyCount} risky option${hiddenRiskyCount === 1 ? "" : "s"} hidden.</small>` : ""}
      ${secondary.length ? `
        <div class="analysis-signals">
          <span>Also detected</span>
          ${secondary.map((match) => `<b>${escapeHtml(match.scenario.label)}</b>`).join("")}
        </div>
      ` : ""}
      <button class="status-helper-action" type="button" data-analysis-focus>Take me to <code>${escapeHtml(commandById(scenario.commandId)?.command || "the command")}</code></button>
    </div>
  `;
  statusAnalysis.querySelector("[data-analysis-focus]").addEventListener("click", (event) => {
    focusStatusScenario(scenario, { origin: event.currentTarget });
  });
}

function analyzeStatus(options = {}) {
  const shouldFocus = options.focus !== false;
  const matches = window.statusMatchesFromText(statusPaste?.value || "");
  renderStatusAnalysis(matches);
  if (shouldFocus && matches[0]) {
    focusStatusScenario(matches[0].scenario, { scroll: false });
  }
}

function currentJourney() {
  return commandJourneys.find((journey) => journey.id === activeJourneyId) || commandJourneys[0];
}

function commandTextForJourneyStep(step) {
  if (step.commandId) {
    return commandById(step.commandId)?.command || "";
  }
  return step.command || "";
}

function focusJourneyStep(step) {
  const command = step.commandId ? commandById(step.commandId) : null;
  const zone = command?.zones.includes("stash") ? "stash" : step.zone || command?.from || "workspace";
  centerZoneInMap(zone);
  selectZone(zone, { pin: true, force: true });
  if (command && visibleCommands().some((item) => item.id === command.id)) {
    selectCommand(command.id, { scroll: false });
    const region = phoneRoutes.offsetWidth ? phoneRoutes : svg;
    const route = region.querySelector(`[data-command-id="${command.id}"]`);
    if (!route) return;
    const frame = document.querySelector(".map-frame");
    const back = addReturnLink(frame, journeyMap, "Back to journey");
    if (region === phoneRoutes) route.after(back);
    route.focus({ preventScroll: true });
    route.scrollIntoView({ block: "center", inline: "center" });
  }
}

function setJourneyStep(index) {
  const journey = currentJourney();
  if (!journey) {
    return;
  }
  activeJourneyStep = Math.max(0, Math.min(index, journey.steps.length - 1));
  const fromList = document.activeElement.hasAttribute("data-journey-step");
  renderJourney();
  if (fromList) journeySteps.querySelector('[aria-current="step"]').focus();
  if (document.activeElement === document.body) journeyCurrent.focus();
}

function renderJourneyOptions() {
  if (!journeyChoice) {
    return;
  }
  journeyChoice.innerHTML = commandJourneys.map((journey) => `
    <option value="${escapeHtml(journey.id)}">${escapeHtml(journey.title)}</option>
  `).join("");
  journeyChoice.value = activeJourneyId;
}

function renderJourney() {
  if (!journeyCurrent || !journeySteps || !journeyReceipt) {
    return;
  }
  const journey = currentJourney();
  if (!journey) {
    journeyCurrent.innerHTML = "";
    journeySteps.innerHTML = "";
    journeyReceipt.innerHTML = "";
    return;
  }
  const step = journey.steps[activeJourneyStep] || journey.steps[0];
  const command = step.commandId ? commandById(step.commandId) : null;
  const commandText = commandTextForJourneyStep(step);
  journeyMap.hidden = !command || command.from === command.to || !applyRiskFilter([command]).length;
  journeyCurrent.tabIndex = -1;
  journeyCurrent.style.setProperty("--journey-color", command?.color || zones[step.zone]?.color || "var(--blue)");
  journeyCurrent.innerHTML = `
    <span>Step ${activeJourneyStep + 1} of ${journey.steps.length}</span>
    <strong>${escapeHtml(step.title)}</strong>
    ${commandText ? `<code>${escapeHtml(commandText)}</code>` : ""}
    <p>${escapeHtml(step.note)}</p>
    ${command ? renderCommandGuide(command, "journey-preview") : ""}
  `;
  journeySteps.innerHTML = journey.steps.map((item, index) => {
    const itemCommand = item.commandId ? commandById(item.commandId) : null;
    const itemColor = itemCommand?.color || zones[item.zone]?.color || "var(--blue)";
    return `
      <li>
        <button type="button" data-journey-step="${index}" style="--journey-color: ${escapeHtml(itemColor)}" aria-current="${index === activeJourneyStep ? "step" : "false"}">
          <span>${index + 1}</span>
          <strong>${escapeHtml(item.title)}</strong>
        </button>
      </li>
    `;
  }).join("");
  journeyReceipt.innerHTML = `
    <span>Command receipt</span>
    <pre><code>${journey.steps.map(commandTextForJourneyStep).filter(Boolean).map(escapeHtml).join("\n")}</code></pre>
  `;
  journeySteps.querySelectorAll("[data-journey-step]").forEach((button) => {
    button.addEventListener("click", () => setJourneyStep(Number(button.dataset.journeyStep)));
  });
  if (journeyPrevButton) {
    journeyPrevButton.disabled = activeJourneyStep === 0;
  }
  if (journeyNextButton) {
    journeyNextButton.disabled = activeJourneyStep >= journey.steps.length - 1;
  }
}

function updateFlows() {
  document.querySelectorAll(".return-link").forEach(link => link.remove());
  const visible = visibleCommands();
  const visibleMap = visible.filter((item) => item.from !== item.to);
  if (pinnedCommandId && !visible.some((item) => item.id === pinnedCommandId)) {
    pinnedCommandId = null;
  }
  updateMapMetrics(visibleMap.length);
  map.classList.toggle("is-everything", displayMode === "all");
  map.classList.toggle("has-selection", displayMode !== "all" && Boolean(selectedZone));
  drawFlows(visibleMap);
  renderPhoneRoutes(visibleMap);
  const items = new Set(visibleMap.map((item) => item.id));
  document.querySelectorAll("[data-command-id]").forEach((group) => {
    const show = items.has(group.dataset.commandId);
    group.querySelectorAll(".flow-line, .flow-ribbon, .flow-label, .flow-daily-marker, .flow-daily-marker-text").forEach((el) => {
      el.classList.toggle("is-visible", show);
    });
  });
  const relatedZones = new Set();
  const mainPathZones = new Set();
  visible.forEach((item) => {
    [item.from, item.to].forEach((zone) => relatedZones.add(zone));
    if (isDailyPathCommand(item)) {
      [item.from, item.to].forEach((zone) => mainPathZones.add(zone));
    }
  });
  if (selectedZone) {
    relatedZones.add(selectedZone);
  }
  document.querySelectorAll("[data-lifeline]").forEach((group) => {
    const involved = displayMode === "all" || relatedZones.has(group.dataset.lifeline);
    group.querySelectorAll(".lifeline").forEach((el) => el.classList.toggle("is-selected", involved));
  });
  zoneEls.forEach((el) => {
    el.classList.toggle("is-related", relatedZones.has(el.dataset.zone));
    el.classList.toggle("is-main-path", mainPathZones.has(el.dataset.zone));
  });
  updateMapJumps();
  renderCommands();
  setActiveCommand(null);
}

function setMode(mode) {
  displayMode = mode;
  modeButtons.forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.mode === mode)));
}

function setRiskFilter(filter) {
  riskFilter = filter === "all" ? "all" : "safe";
  riskButtons.forEach((item) => {
    item.setAttribute("aria-pressed", String(item.dataset.riskFilter === riskFilter));
  });
}

function selectZone(zone, options = {}) {
  if (options.pin && pinnedZone === zone && !options.force) {
    selectedZone = null;
    pinnedZone = null;
    pinnedCommandId = null;
    setMode("focused");
    zoneEls.forEach((el) => el.classList.remove("is-selected", "is-pinned", "is-related", "is-main-path"));
    updateFlows();
    return;
  }
  if (zone !== selectedZone) pinnedCommandId = null;
  selectedZone = zone;
  if (options.pin) {
    pinnedZone = zone;
  }
  setMode("focused");
  zoneEls.forEach((el) => {
    el.classList.toggle("is-selected", el.dataset.zone === zone);
    el.classList.toggle("is-pinned", el.dataset.zone === pinnedZone);
  });
  updateFlows();
}

zoneEls.forEach((zone) => {
  zone.addEventListener("mouseenter", () => {
    if (displayMode === "focused" && !pinnedZone && !pinnedCommandId) {
      selectZone(zone.dataset.zone);
    }
  });
  zone.addEventListener("focus", () => {
    if (displayMode === "focused" && !pinnedZone && !pinnedCommandId) {
      selectZone(zone.dataset.zone);
    }
  });
  zone.addEventListener("click", () => selectZone(zone.dataset.zone, { pin: true }));
  zone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectZone(zone.dataset.zone, { pin: true });
    }
  });
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.mode === "focused" && !selectedZone) {
      selectZone("workspace");
      centerZoneInMap("workspace");
      return;
    }
    setMode(button.dataset.mode);
    if (displayMode === "all") {
      selectedZone = null;
      pinnedZone = null;
      zoneEls.forEach((el) => el.classList.remove("is-selected", "is-pinned"));
    }
    updateFlows();
  });
});

riskButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setRiskFilter(button.dataset.riskFilter);
    renderJourney();
    renderStatusHelper();
    analyzeStatus({ focus: false });
    updateFlows();
  });
});

if (statusHelperChoice) {
  statusHelperChoice.addEventListener("change", renderStatusHelper);
}

if (analyzeStatusButton) {
  analyzeStatusButton.addEventListener("click", () => analyzeStatus());
}

if (loadStatusSampleButton && statusPaste) {
  loadStatusSampleButton.addEventListener("click", () => {
    statusPaste.value = sampleStatusOutput;
    analyzeStatus();
  });
}

if (clearStatusButton && statusPaste) {
  clearStatusButton.addEventListener("click", () => {
    statusPaste.value = "";
    statusPaste.dispatchEvent(new Event("input"));
    statusPaste.focus();
  });
}

if (statusPaste) {
  statusPaste.addEventListener("input", () => {
    if (statusPaste.value.trim()) {
      statusAnalysis.textContent = "Status changed. Choose Analyze to refresh the advice.";
    } else {
      renderStatusAnalysis([], false);
    }
    pinnedCommandId = null;
    setActiveCommand(null);
    commandList.querySelector(".return-link")?.remove();
    commandList.querySelector(".is-just-focused")?.classList.remove("is-just-focused");
  });
  statusPaste.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      analyzeStatus();
    }
  });
}

if (journeyChoice) {
  journeyChoice.addEventListener("change", () => {
    activeJourneyId = journeyChoice.value;
    activeJourneyStep = 0;
    renderJourney();
  });
}

journeyMap.addEventListener("click", () => focusJourneyStep(currentJourney().steps[activeJourneyStep]));

if (journeyPrevButton) {
  journeyPrevButton.addEventListener("click", () => setJourneyStep(activeJourneyStep - 1));
}

if (journeyNextButton) {
  journeyNextButton.addEventListener("click", () => setJourneyStep(activeJourneyStep + 1));
}

mapJumpButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const zone = button.dataset.jumpZone;
    centerZoneInMap(zone);
    if (selectedZone !== zone || pinnedZone !== zone) {
      selectZone(zone, { pin: true });
    }
  });
});

themeButtons.forEach((button) => {
  button.addEventListener("click", () => setTheme(button.dataset.themeChoice));
});

setTheme(initialTheme());
setRiskFilter("safe");
renderStatusHelperOptions();
renderStatusAnalysis([], false);
renderJourneyOptions();
renderJourney();
drawLifelines();
selectZone("workspace");
window.requestAnimationFrame(() => centerZoneInMap("workspace"));
