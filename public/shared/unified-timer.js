(function () {
  const BASE_STORAGE_KEY = 'quizArenaUnifiedTimerState';
  function getStorageKey() {
    if (typeof getUserPrefixedKey === 'function') {
      return getUserPrefixedKey(BASE_STORAGE_KEY);
    }
    return BASE_STORAGE_KEY;
  }
  const STYLE_ID = 'quizArenaUnifiedTimerStyles';
  const WIDGET_ID = 'quizArenaUnifiedTimer';
  const DRAG_THRESHOLD = 6;
  const VIEWPORT_PADDING = 8;
  const HALF_MINUTE_MS = 30000;
  const CATEGORY_ROUTE_TO_ID = {
    'sajdah.html': 1,
    'dialects.html': 2,
    'riyadhlandmarks.html': 3,
    'landmark.html': 4,
    'opposite.html': 5,
    'flags.html': 6,
    'currency.html': 7,
    'map.html': 8,
    'movies.html': 9,
    'music.html': 10,
    'roman.html': 11,
    'traffic.html': 12,
    'who.html': 13,
    'word.html': 14,
    'اختصارات.html': 15,
    'sports.html': 16,
    'عكس.html': 17,
    'مرادفات.html': 18,
    'مصطلحات.html': 19,
    'معاني.html': 20,
    "car90's.html": 21,
    'crossword.html': 22,
    'crossword copy.html': 23,
    'CTRL.html': 24,
    'CTRL copy.html': 25,
    'element.html': 26,
    'tamthil.html': 27,
    'khayrakum.html': 28,
    'khayrakum copy.html': 29,
    'air.html': 30,
    'air copy.html': 31,
    'air copy 2.html': 32,
    'cars.html': 33,
    'month.html': 34,
    'cartoon.html': 35,
    'cartoon copy.html': 36,
    'sports1.html': 37,
    'logo.html': 38,
    'logo copy.html': 39,
    'logo copy 2.html': 40,
    'mark.html': 41,
    'line.html': 42,
    'line copy.html': 43,
    'قواعد.html': 44,
    'photomeans.html': 45,
    'famous.html': 46,
    'sports2.html': 47,
    'quotes.html': 48,
    'Verse.html': 49,
    'Doaa.html': 50,
    'spot_difference.html': 51,
    'الكلمات العامية.html': 52,
    'sports3.html': 53,
    'movies copy.html': 54,
    'music copy.html': 55,
    'music copy2.html': 56,
    'music copy3.html': 57,
    'opposite copy.html': 59,
    'photomeans copy.html': 60,
    'quotes copy.html': 61,
    'sajdah copy.html': 62,
    'tamthil copy.html': 63,
    'Verse copy.html': 64,
    'who copy.html': 65,
    'who copy 2.html': 66,
    'who copy 3.html': 67,
    'who copy 4.html': 68,
    'word copy.html': 69,
    'word copy 2.html': 70,
    'اختصارات copy.html': 71,
    'اختصارات copy 2.html': 72,
    'اختصارات copy 3.html': 73,
    'عكس copy.html': 74,
    'عكس copy 2.html': 75,
    'عكس copy 3.html': 76,
    'قواعد copy.html': 77,
    'مرادفات copy.html': 78,
    'مرادفات copy 2.html': 79,
    'مصطلحات copy.html': 80,
    'مصطلحات copy 2.html': 81,
    'معاني copy.html': 82,
    'flags4.html': 83,
    'flags2.html': 84,
    'flags3.html': 85,
    'mark copy 2.html': 87,
    'mark copy.html': 88
  };

  function getDefaultState() {
    return {
      elapsedMs: 0,
      isRunning: false,
      startedAt: null,
      position: null,
      lastAlertSlot: 0,
      isHidden: false
    };
  }

  function normalizePosition(position) {
    if (!position || typeof position !== 'object') {
      return null;
    }

    const x = Number(position.x);
    const y = Number(position.y);

    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return null;
    }

    return { x, y };
  }

  function normalizeAlertSlot(alertSlot) {
    const parsed = Number(alertSlot);

    if (!Number.isFinite(parsed) || parsed < 0) {
      return null;
    }

    return Math.floor(parsed);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(getStorageKey());
      if (!raw) {
        return getDefaultState();
      }
      const parsed = JSON.parse(raw);
      const nextState = {
        elapsedMs: Number(parsed.elapsedMs) || 0,
        isRunning: Boolean(parsed.isRunning),
        startedAt: parsed.startedAt ? Number(parsed.startedAt) || null : null,
        position: normalizePosition(parsed.position),
        isHidden: Boolean(parsed.isHidden)
      };

      const lastAlertSlot = normalizeAlertSlot(parsed.lastAlertSlot);

      return {
        ...nextState,
        lastAlertSlot: lastAlertSlot !== null
          ? lastAlertSlot
          : Math.floor(totalElapsedMs(nextState) / HALF_MINUTE_MS)
      };
    } catch (error) {
      console.warn('Failed to load unified timer state', error);
      return getDefaultState();
    }
  }

  let state = loadState();
  let intervalId = null;
  let dragState = null;
  let ignoreClick = false;
  let widget = null;
  let timerShell = null;
  let toggleButton = null;
  let resetButton = null;
  let visibilityButton = null;
  let revealButton = null;
  let timeValue = null;
  let hintValue = null;
  let audioContext = null;
  let activeAlertTones = [];
  let pendingAlertTimeoutIds = [];
  let alertPlaybackToken = 0;

  function saveState() {
    localStorage.setItem(getStorageKey(), JSON.stringify(state));
  }

  function totalElapsedMs(snapshot) {
    const currentState = snapshot || state;
    if (!currentState.isRunning || !currentState.startedAt) {
      return currentState.elapsedMs;
    }
    return currentState.elapsedMs + (Date.now() - currentState.startedAt);
  }

  function formatTime(milliseconds) {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return [minutes, seconds]
      .map((value) => String(value).padStart(2, '0'))
      .join(':');
  }

  function ensureAudioContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;

    if (!AudioContextConstructor) {
      return null;
    }

    if (!audioContext) {
      try {
        audioContext = new AudioContextConstructor();
      } catch (error) {
        console.warn('Failed to initialize unified timer audio', error);
        return null;
      }
    }

    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(function () {
        return null;
      });
    }

    return audioContext;
  }

  function removePendingAlertTimeout(timeoutId) {
    pendingAlertTimeoutIds = pendingAlertTimeoutIds.filter(function (currentTimeoutId) {
      return currentTimeoutId !== timeoutId;
    });
  }

  function unregisterActiveAlertTone(entry) {
    activeAlertTones = activeAlertTones.filter(function (currentEntry) {
      return currentEntry !== entry;
    });
  }

  function stopAlertSound() {
    alertPlaybackToken += 1;

    pendingAlertTimeoutIds.forEach(function (timeoutId) {
      window.clearTimeout(timeoutId);
    });
    pendingAlertTimeoutIds = [];

    activeAlertTones.forEach(function (entry) {
      if (entry.stopped) {
        return;
      }

      entry.stopped = true;

      try {
        const muteAt = entry.gainNode.context.currentTime;
        entry.gainNode.gain.cancelScheduledValues(muteAt);
        entry.gainNode.gain.setValueAtTime(0.0001, muteAt);
      } catch (error) {
        return null;
      }

      try {
        entry.oscillator.stop();
      } catch (error) {}

      try {
        entry.oscillator.disconnect();
      } catch (error) {}

      try {
        entry.gainNode.disconnect();
      } catch (error) {}
    });

    activeAlertTones = [];
  }

  function playAlertTone(context, frequency, playbackToken) {
    if (playbackToken !== alertPlaybackToken) {
      return;
    }

    const oscillator = context.createOscillator();
    const gainNode = context.createGain();
    const toneStart = context.currentTime;
    const toneEnd = toneStart + 0.14;
    const alertTone = {
      oscillator,
      gainNode,
      stopped: false,
      playbackToken
    };

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, toneStart);
    gainNode.gain.setValueAtTime(0.0001, toneStart);
    gainNode.gain.exponentialRampToValueAtTime(0.14, toneStart + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, toneEnd);

    oscillator.connect(gainNode);
    gainNode.connect(context.destination);
    activeAlertTones.push(alertTone);

    oscillator.addEventListener('ended', function () {
      unregisterActiveAlertTone(alertTone);
      oscillator.disconnect();
      gainNode.disconnect();
    }, { once: true });

    oscillator.start(toneStart);
    oscillator.stop(toneEnd + 0.01);
  }

  function playHalfMinuteAlert() {
    const context = ensureAudioContext();
    const liveState = loadState();

    if (!context || context.state !== 'running' || !liveState.isRunning || !liveState.startedAt) {
      return;
    }

    stopAlertSound();
    alertPlaybackToken += 1;
    const playbackToken = alertPlaybackToken;

    playAlertTone(context, 880, playbackToken);

    const secondToneTimeoutId = window.setTimeout(function () {
      removePendingAlertTimeout(secondToneTimeoutId);
      const liveStateSnapshot = loadState();

      if (playbackToken !== alertPlaybackToken || !liveStateSnapshot.isRunning || !liveStateSnapshot.startedAt) {
        return;
      }

      playAlertTone(context, 1174, playbackToken);
    }, 180);

    pendingAlertTimeoutIds.push(secondToneTimeoutId);
  }

  function maybePlayHalfMinuteAlert(elapsedMs, running) {
    const liveState = loadState();

    if (!running || !liveState.isRunning || !liveState.startedAt) {
      return;
    }

    const currentAlertSlot = Math.floor(elapsedMs / HALF_MINUTE_MS);
    const lastAlertSlot = Math.max(state.lastAlertSlot, liveState.lastAlertSlot || 0);

    if (currentAlertSlot <= 0 || currentAlertSlot <= lastAlertSlot) {
      return;
    }

    state = {
      ...state,
      lastAlertSlot: currentAlertSlot
    };

    saveState();
    playHalfMinuteAlert();
  }

  function registerAudioUnlock() {
    const unlockAudio = function () {
      ensureAudioContext();
      document.removeEventListener('pointerdown', unlockAudio, true);
      document.removeEventListener('keydown', unlockAudio, true);
      document.removeEventListener('touchstart', unlockAudio, true);
    };

    document.addEventListener('pointerdown', unlockAudio, true);
    document.addEventListener('keydown', unlockAudio, true);
    document.addEventListener('touchstart', unlockAudio, true);
  }

  function getCurrentPageRoute() {
    const pathName = decodeURIComponent(window.location.pathname || '');
    const normalizedPath = pathName.replace(/\\/g, '/');
    const route = normalizedPath.split('/').pop();
    return route ? route.toLowerCase() : '';
  }

  function getCategoriesIndexHref() {
    const pathName = decodeURIComponent(window.location.pathname || '');
    return pathName.includes('/islamic/') ? '../index.html' : 'index.html';
  }

  function getCategoryReturnHref() {
    const categoryId = CATEGORY_ROUTE_TO_ID[getCurrentPageRoute()];

    if (!Number.isFinite(categoryId) || categoryId <= 0) {
      return null;
    }

    return `${getCategoriesIndexHref()}#category-${categoryId}`;
  }

  function bindCategoryReturnNavigation() {
    document.addEventListener('click', function (event) {
      if (!(event.target instanceof Element)) {
        return;
      }

      const backButton = event.target.closest('#backToCategoriesBtn');
      if (!backButton) {
        return;
      }

      const returnHref = getCategoryReturnHref();
      if (!returnHref) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.href = returnHref;
    }, true);
  }

  function stopTicking() {
    if (intervalId) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  }

  function startTicking() {
    if (intervalId) {
      return;
    }
    intervalId = window.setInterval(render, 250);
  }

  function clampPosition(position) {
    if (!widget || !position) {
      return null;
    }

    const rect = widget.getBoundingClientRect();
    const width = rect.width || widget.offsetWidth || 162;
    const height = rect.height || widget.offsetHeight || 72;
    const maxX = Math.max(VIEWPORT_PADDING, window.innerWidth - width - VIEWPORT_PADDING);
    const maxY = Math.max(VIEWPORT_PADDING, window.innerHeight - height - VIEWPORT_PADDING);

    return {
      x: Math.min(Math.max(VIEWPORT_PADDING, position.x), maxX),
      y: Math.min(Math.max(VIEWPORT_PADDING, position.y), maxY)
    };
  }

  function applyPosition(position) {
    if (!widget) {
      return;
    }

    if (!position) {
      widget.classList.remove('has-custom-position');
      widget.style.left = '';
      widget.style.top = '';
      widget.style.right = '';
      widget.style.bottom = '';
      return;
    }

    widget.classList.add('has-custom-position');
    widget.style.left = `${position.x}px`;
    widget.style.top = `${position.y}px`;
    widget.style.right = 'auto';
    widget.style.bottom = 'auto';
  }

  function updatePosition(position, persist) {
    const nextPosition = clampPosition(position);
    state = {
      ...state,
      position: nextPosition
    };
    applyPosition(nextPosition);
    if (persist) {
      saveState();
    }
  }

  function syncPositionToViewport(persist) {
    if (!state.position) {
      applyPosition(null);
      return;
    }

    updatePosition(state.position, persist);
  }

  function beginDrag(event) {
    if (!widget) {
      return;
    }

    if (event.target && event.target.closest('.timer-action-btn')) {
      return;
    }

    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    const rect = widget.getBoundingClientRect();
    dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      hasMoved: false,
      previousUserSelect: document.body.style.userSelect
    };

    if (widget.setPointerCapture) {
      widget.setPointerCapture(event.pointerId);
    }
  }

  function continueDrag(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }

    const deltaX = event.clientX - dragState.startX;
    const deltaY = event.clientY - dragState.startY;

    if (!dragState.hasMoved && Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD) {
      return;
    }

    if (!dragState.hasMoved) {
      dragState.hasMoved = true;
      widget.classList.add('is-dragging');
      document.body.style.userSelect = 'none';
    }

    event.preventDefault();
    updatePosition({
      x: dragState.originX + deltaX,
      y: dragState.originY + deltaY
    }, false);
  }

  function endDrag(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }

    const wasDragging = dragState.hasMoved;

    if (widget.releasePointerCapture) {
      widget.releasePointerCapture(event.pointerId);
    }

    widget.classList.remove('is-dragging');
    document.body.style.userSelect = dragState.previousUserSelect;
    dragState = null;

    if (!wasDragging) {
      return;
    }

    saveState();
    ignoreClick = true;
    window.setTimeout(function () {
      ignoreClick = false;
    }, 80);
  }

  function render() {
    if (!widget || !timerShell || !timeValue || !hintValue || !toggleButton || !visibilityButton || !revealButton) {
      return;
    }

    const running = state.isRunning && Boolean(state.startedAt);
    const elapsedMs = totalElapsedMs();

    maybePlayHalfMinuteAlert(elapsedMs, running);
    timeValue.textContent = formatTime(elapsedMs);
    hintValue.textContent = 'اسحب لتحريك المؤقت';
    widget.classList.toggle('is-running', running);
    widget.classList.toggle('is-hidden', Boolean(state.isHidden));
    widget.setAttribute('aria-label', state.isHidden ? 'المؤقت الموحد مخفي' : 'المؤقت الموحد');
    widget.title = state.isHidden ? 'اضغط على زر الساعة لإظهار المؤقت' : 'اسحب لتحريك المؤقت';
    timerShell.setAttribute('aria-hidden', state.isHidden ? 'true' : 'false');
    toggleButton.textContent = running ? '⏸' : '▶';
    toggleButton.setAttribute('aria-label', running ? 'إيقاف المؤقت الموحد' : 'تشغيل المؤقت الموحد');
    toggleButton.title = running ? 'إيقاف المؤقت' : 'تشغيل المؤقت';
    toggleButton.classList.toggle('is-stop', running);
    visibilityButton.textContent = '✕';
    visibilityButton.setAttribute('aria-label', 'إخفاء بطاقة المؤقت الموحد');
    visibilityButton.title = 'إخفاء المؤقت';
    revealButton.textContent = '⏱';
    revealButton.setAttribute('aria-label', 'إظهار بطاقة المؤقت الموحد');
    revealButton.title = 'إظهار المؤقت';
    revealButton.classList.toggle('is-running', running);

    if (resetButton) {
      resetButton.disabled = elapsedMs === 0 && !running;
    }
  }

  function syncTicking() {
    if (state.isRunning && state.startedAt) {
      startTicking();
    } else {
      stopTicking();
      stopAlertSound();
    }
  }

  function toggleTimer() {
    ensureAudioContext();

    if (state.isRunning && state.startedAt) {
      state = {
        elapsedMs: totalElapsedMs(),
        isRunning: false,
        startedAt: null,
        position: state.position,
        lastAlertSlot: state.lastAlertSlot
      };
    } else {
      state = {
        elapsedMs: state.elapsedMs,
        isRunning: true,
        startedAt: Date.now(),
        position: state.position,
        lastAlertSlot: state.lastAlertSlot
      };
    }

    saveState();
    syncTicking();
    render();
  }

  function resetTimer() {
    state = {
      elapsedMs: 0,
      isRunning: false,
      startedAt: null,
      position: state.position,
      lastAlertSlot: 0,
      isHidden: state.isHidden
    };

    saveState();
    syncTicking();
    render();
  }

  function setHidden(isHidden) {
    state = {
      elapsedMs: state.elapsedMs,
      isRunning: state.isRunning,
      startedAt: state.startedAt,
      position: state.position,
      lastAlertSlot: state.lastAlertSlot,
      isHidden: Boolean(isHidden)
    };

    saveState();
    render();
    window.requestAnimationFrame(function () {
      syncPositionToViewport(true);
    });
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${WIDGET_ID} {
        position: fixed;
        left: max(16px, env(safe-area-inset-left));
        bottom: max(16px, env(safe-area-inset-bottom));
        z-index: 99999;
        min-width: 200px;
        padding: 15px 16px;
        border: 1px solid rgba(255,255,255,0.14);
        border-radius: 20px;
        background: linear-gradient(135deg, rgba(26, 26, 31, 0.48), rgba(52, 52, 58, 0.36));
        color: #e9f109;
        box-shadow: 0 20px 34px rgba(0,0,0,0.28);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        cursor: grab;
        transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
        font-family: "Cairo", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
        outline: none;
      }

      #${WIDGET_ID}.is-hidden {
        min-width: auto;
        width: auto;
        padding: 6px;
        border-radius: 16px;
        align-items: center;
        gap: 0;
      }

      #${WIDGET_ID}.is-hidden:hover {
        transform: none;
      }

      #${WIDGET_ID}:hover {
        transform: translateY(-2px);
        box-shadow: 0 24px 40px rgba(0,0,0,0.34);
      }

      #${WIDGET_ID}.is-running {
        border-color: rgba(255,215,0,0.42);
        box-shadow: 0 22px 44px rgba(0,0,0,0.34), 0 0 0 1px rgba(255,215,0,0.1);
      }

      #${WIDGET_ID}.has-custom-position,
      #${WIDGET_ID}.has-custom-position:hover,
      #${WIDGET_ID}.is-dragging,
      #${WIDGET_ID}.is-dragging:hover {
        transform: none !important;
      }

      #${WIDGET_ID}.is-dragging {
        cursor: grabbing;
        transition: none;
      }

      #${WIDGET_ID} .timer-label {
        font-size: 1.65rem;
        font-weight: 800;
        line-height: 1;
        letter-spacing: 0.2px;
        color: rgba(216, 235, 7, 0.82);
      }

      #${WIDGET_ID} .timer-head {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      #${WIDGET_ID} .timer-shell {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
      }

      #${WIDGET_ID}.is-hidden .timer-shell {
        display: none;
      }

      #${WIDGET_ID} .timer-actions {
        width: 100%;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        justify-content: center;
      }

      #${WIDGET_ID} .timer-action-btn {
        border: 0;
        border-radius: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-weight: 900;
        cursor: pointer;
        transition: background 0.2s ease, transform 0.2s ease, opacity 0.2s ease, color 0.2s ease;
      }

      #${WIDGET_ID} .timer-toggle-btn {
        width: 60px;
        height: 60px;
        padding: 0;
        background: rgba(255,215,0,0.18);
        color: #fff5b3;
        font-size: 1.52rem;
        line-height: 1;
      }

      #${WIDGET_ID} .timer-toggle-btn:hover {
        background: rgba(255,215,0,0.28);
        transform: translateY(-1px);
      }

      #${WIDGET_ID} .timer-toggle-btn.is-stop {
        background: rgba(239,68,68,0.22);
        color: #ffd3d3;
      }

      #${WIDGET_ID} .timer-toggle-btn.is-stop:hover {
        background: rgba(239,68,68,0.3);
      }

      #${WIDGET_ID} .timer-reset-btn {
        width: 60px;
        height: 60px;
        background: rgba(255,255,255,0.1);
        color: #ffffff;
        font-size: 1.3rem;
      }

      #${WIDGET_ID} .timer-visibility-btn {
        width: 50px;
        height: 50px;
        background: rgba(255,255,255,0.1);
        color: #ffffff;
        font-size: 1.2rem;
      }

      #${WIDGET_ID} .timer-visibility-btn:hover {
        background: rgba(255,255,255,0.18);
        transform: translateY(-1px);
      }

      #${WIDGET_ID} .timer-reveal-btn {
        display: none;
        width: 46px;
        height: 46px;
        padding: 0;
        background: #ffe27a;
        color: #0d3ce3;
        font-size: 1.18rem;
      }

      #${WIDGET_ID}.is-hidden .timer-reveal-btn {
        display: inline-flex;
      }

      #${WIDGET_ID} .timer-reveal-btn:hover {
        background: rgba(255,215,0,0.34);
        transform: translateY(-1px);
      }

      #${WIDGET_ID} .timer-reveal-btn.is-running {
        background: rgba(243, 207, 3, 0.42);
        color: #fff3b0;
      }

      #${WIDGET_ID} .timer-reset-btn:hover:not(:disabled) {
        background: rgba(255,255,255,0.18);
        transform: scale(1.04);
      }

      #${WIDGET_ID} .timer-reset-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      #${WIDGET_ID} .timer-reset-btn:focus-visible,
      #${WIDGET_ID} .timer-visibility-btn:focus-visible,
      #${WIDGET_ID} .timer-reveal-btn:focus-visible,
      #${WIDGET_ID} .timer-toggle-btn:focus-visible,
      #${WIDGET_ID}:focus-visible {
        outline: 2px solid rgba(255,215,0,0.65);
        outline-offset: 2px;
      }

      #${WIDGET_ID} .timer-value {
        width: 100%;
        font-size: 4rem;
        font-weight: 900;
        line-height: 1;
        letter-spacing: 1.4px;
        text-align: center;
        color: #f3f306;
      }

      #${WIDGET_ID}.is-running .timer-value {
        color: #ffe27a;
      }

      #${WIDGET_ID} .timer-hint {
        width: 100%;
        font-size: 0.84rem;
        font-weight: 700;
        text-align: center;
        color: rgba(255,255,255,0.68);
      }

      @media (max-width: 640px) {
        #${WIDGET_ID} {
          left: 50%;
          transform: translateX(-50%);
          bottom: max(12px, env(safe-area-inset-bottom));
          min-width: 188px;
          padding: 13px 15px;
          align-items: center;
          text-align: center;
        }

        #${WIDGET_ID} .timer-head {
          justify-content: center;
        }

        #${WIDGET_ID} .timer-actions {
          width: 100%;
          justify-content: center;
        }

        #${WIDGET_ID}:hover {
          transform: translateX(-50%) translateY(-2px);
        }
      }
    `;

    document.head.appendChild(style);
  }

  function mount() {
    if (!document.body || document.getElementById(WIDGET_ID)) {
      return;
    }

    injectStyles();

    widget = document.createElement('div');
    widget.id = WIDGET_ID;
    widget.setAttribute('role', 'group');
    widget.innerHTML = [
      '<div class="timer-shell">',
      '  <div class="timer-head">',
      '    <span class="timer-actions">',
      '      <button class="timer-action-btn timer-toggle-btn" type="button" aria-label="تشغيل المؤقت الموحد" title="تشغيل المؤقت">▶</button>',
      '      <button class="timer-action-btn timer-reset-btn" type="button" aria-label="تصفير المؤقت الموحد" title="تصفير المؤقت">↺</button>',
      '      <button class="timer-action-btn timer-visibility-btn" type="button" aria-label="إخفاء بطاقة المؤقت الموحد" title="إخفاء المؤقت">✕</button>',
      '    </span>',
      '  </div>',
      '  <span class="timer-value">00:00</span>',
      '  <span class="timer-hint">اسحب لتحريك المؤقت</span>',
      '</div>',
      '<button class="timer-action-btn timer-reveal-btn" type="button" aria-label="إظهار بطاقة المؤقت الموحد" title="إظهار المؤقت">⏱</button>'
    ].join('');

    timerShell = widget.querySelector('.timer-shell');
    toggleButton = widget.querySelector('.timer-toggle-btn');
    resetButton = widget.querySelector('.timer-reset-btn');
    visibilityButton = widget.querySelector('.timer-visibility-btn');
    revealButton = widget.querySelector('.timer-reveal-btn');
    timeValue = widget.querySelector('.timer-value');
    hintValue = widget.querySelector('.timer-hint');

    registerAudioUnlock();

    widget.addEventListener('pointerdown', beginDrag);
    widget.addEventListener('pointermove', continueDrag);
    widget.addEventListener('pointerup', endDrag);
    widget.addEventListener('pointercancel', endDrag);
    widget.addEventListener('click', function (event) {
      if (ignoreClick) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    });

    if (toggleButton) {
      toggleButton.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) {
          return;
        }
        event.stopPropagation();
      });
      toggleButton.addEventListener('pointerup', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        toggleTimer();
      });
      toggleButton.addEventListener('click', function (event) {
        if (event.detail !== 0) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        toggleTimer();
      });
    }

    if (resetButton) {
      resetButton.addEventListener('pointerdown', function (event) {
        event.stopPropagation();
      });
      resetButton.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        resetTimer();
      });
    }

    if (visibilityButton) {
      visibilityButton.addEventListener('pointerdown', function (event) {
        event.stopPropagation();
      });
      visibilityButton.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        setHidden(true);
      });
    }

    if (revealButton) {
      revealButton.addEventListener('pointerdown', function (event) {
        event.stopPropagation();
      });
      revealButton.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        setHidden(false);
      });
    }

    document.body.appendChild(widget);

    syncPositionToViewport(false);
    syncTicking();
    render();
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== getStorageKey()) {
      return;
    }

    state = loadState();
    syncTicking();
    syncPositionToViewport(false);
    render();
  });

  window.addEventListener('resize', function () {
    syncPositionToViewport(true);
  });

  bindCategoryReturnNavigation();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();