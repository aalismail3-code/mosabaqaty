(() => {
  if (window.__gameKeyboardShortcutsInstalled) {
    return;
  }

  window.__gameKeyboardShortcutsInstalled = true;

  function getById(id) {
    return document.getElementById(id);
  }

  function isTypingTarget(target) {
    return !!target && (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable
    );
  }

  function isNativeActionTarget(target) {
    return !!target && (
      target.tagName === 'BUTTON' ||
      target.tagName === 'A' ||
      isTypingTarget(target)
    );
  }

  function isVisibleButton(button) {
    if (!button || button.disabled) {
      return false;
    }

    const style = window.getComputedStyle(button);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }

    return button.offsetParent !== null || style.position === 'fixed';
  }

  function clickVisibleButton(ids) {
    for (const id of ids) {
      const button = getById(id);
      if (isVisibleButton(button)) {
        button.click();
        return true;
      }
    }

    return false;
  }

  function closeStandardOverlay() {
    const overlay = getById('imageOverlay');
    if (!overlay || !overlay.classList.contains('active')) {
      return false;
    }

    overlay.classList.remove('active');
    overlay.setAttribute('aria-hidden', 'true');

    const overlayImage = getById('overlayImage');
    if (overlayImage && typeof overlayImage.src === 'string') {
      overlayImage.src = '';
    }

    return true;
  }

  function hasVisibleTypingKeyboard() {
    const keyboard = getById('keyboard');
    if (keyboard) {
      const style = window.getComputedStyle(keyboard);
      return style.display !== 'none' && style.visibility !== 'hidden';
    }

    return false;
  }

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (isTypingTarget(event.target)) {
      return;
    }

    const overlay = getById('imageOverlay');
    if (overlay && overlay.classList.contains('active')) {
      if (event.key === 'Escape' && closeStandardOverlay()) {
        event.preventDefault();
      }
      return;
    }

    if (event.key === 'Backspace' && hasVisibleTypingKeyboard()) {
      return;
    }

    if ((event.key === 'Backspace' || event.key === 'BrowserBack' || event.key === 'Escape') && clickVisibleButton(['backToBoardBtn', 'backToCategoriesBtn'])) {
      event.preventDefault();
      return;
    }

    if ((event.key === 'Enter' || event.key === 'NumpadEnter') && !isNativeActionTarget(event.target) && clickVisibleButton(['revealAnswerBtn', 'toggleTurnBtn'])) {
      event.preventDefault();
    }
  });
})();