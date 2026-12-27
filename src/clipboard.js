// Keep a selectable fallback even for multi-line command histories on file://.
window.copyGitText = async function (button, text) {
  const feedback = button.nextElementSibling;
  feedback.replaceChildren();
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = "Copied";
  } catch {
    const manual = document.createElement("code");
    manual.textContent = text;
    feedback.append("Clipboard unavailable. Copy the selected text manually. ", manual);
    const range = document.createRange();
    range.selectNodeContents(manual);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
};
