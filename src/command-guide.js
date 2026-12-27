function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderCommandGuide(item, className = "command-preview") {
  const { before, after, effect, verify, undo } = item.preview;
  const facts = [
    ["When to use it", before],
    ["What changes", after],
    ["Keep in mind", effect],
    ["How to verify", verify],
    ["Undo or recover", undo]
  ];
  const content = `
    <div class="${className}">
      ${facts.map(([label, text]) => `
        <div>
          <span>${label}</span>
          <p>${escapeHtml(text)}</p>
        </div>
      `).join("")}
    </div>
  `;
  if (className === "spotlight-preview") return content;

  return `
    <details class="command-guide">
      <summary>When to use it, verify and undo</summary>
      ${content}
    </details>
  `;
}

function spotlightMarkup(item) {
  const { zones, mainPathCommandIds } = window.gitMapData;
  const from = zones[item.from];
  const to = zones[item.to];
  const samePlace = item.from === item.to;
  return `
    <div class="spotlight-top">
      <div>
        <span class="spotlight-kicker">${mainPathCommandIds.has(item.id) ? "Daily route" : "Command route"}</span>
        <h3>${escapeHtml(item.title)}</h3>
      </div>
      <div class="spotlight-route" aria-label="Command route">
        <span>${escapeHtml(from.label)}</span>
        <b>${samePlace ? "loop" : "->"}</b>
        ${samePlace ? "" : `<span>${escapeHtml(to.label)}</span>`}
      </div>
    </div>
    <div class="spotlight-command-row">
      <code>${escapeHtml(item.command)}</code>
      <button class="copy-button spotlight-copy" type="button" data-spotlight-copy aria-label="Copy ${escapeHtml(item.command)}">Copy</button><span role="status"></span>
    </div>
    <p>${escapeHtml(item.note)}</p>
    ${item.caution ? `<strong class="badge">${escapeHtml(item.caution)}</strong>` : ""}
    ${renderCommandGuide(item, "spotlight-preview")}
  `;
}
