(() => {
  const appearance = document.querySelector(".map-settings") || document.querySelector(".appearance");
  if (appearance) {
    const compact = window.matchMedia("(max-width: 720px)");
    const fitControls = () => { appearance.open = !compact.matches; };
    fitControls();
    compact.addEventListener("change", fitControls);
  }

  const hint = document.querySelector("#start-here");
  if (!hint) return;

  const key = `git-map-hint-${hint.dataset.hint}`;
  try {
    hint.hidden = window.localStorage.getItem(key) === "1";
  } catch {
    hint.hidden = false;
  }

  hint.querySelector("button").addEventListener("click", () => {
    hint.hidden = true;
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      // Dismiss for this visit even when browser storage is disabled.
    }
  });
})();
