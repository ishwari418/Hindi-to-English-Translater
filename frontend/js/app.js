/**
 * HindiTranslate AI - Frontend Application Controller
 */
(function () {
  const HISTORY_STORAGE_KEY = 'hinditranslate_history_v1';
  const THEME_STORAGE_KEY = 'hinditranslate_theme';
  const MAX_HISTORY_ITEMS = 15;

  let maxTextLength = 5000;
  let isTranslating = false;
  let currentTranslation = '';
  let copyResetTimer = null;

  // DOM Elements
  const elements = {
    apiStatusBadge: document.getElementById('apiStatusBadge'),
    apiStatusText: document.getElementById('apiStatusText'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),

    errorBanner: document.getElementById('errorBanner'),
    errorMessage: document.getElementById('errorMessage'),
    dismissErrorBtn: document.getElementById('dismissErrorBtn'),

    sourceLanguageSelect: document.getElementById('sourceLanguageSelect'),
    targetLanguageSelect: document.getElementById('targetLanguageSelect'),
    swapLanguagesBtn: document.getElementById('swapLanguagesBtn'),

    sourceText: document.getElementById('sourceText'),
    outputText: document.getElementById('outputText'),
    outputLoading: document.getElementById('outputLoading'),

    charCounter: document.getElementById('charCounter'),
    outputCharCounter: document.getElementById('outputCharCounter'),

    clearInputBtn: document.getElementById('clearInputBtn'),
    clearOutputBtn: document.getElementById('clearOutputBtn'),
    clearBothBtn: document.getElementById('clearBothBtn'),
    copyOutputBtn: document.getElementById('copyOutputBtn'),
    copyBtnLabel: document.getElementById('copyBtnLabel'),

    translateBtn: document.getElementById('translateBtn'),
    translateBtnText: document.getElementById('translateBtnText'),

    historyList: document.getElementById('historyList'),
    historyEmpty: document.getElementById('historyEmpty'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  };

  /* -------------------- Theme Management -------------------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      applyTheme(saved);
      return;
    }
    const prefersDark =
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  /* -------------------- API Health Status -------------------- */
  function setStatusBadge(variant, text) {
    elements.apiStatusBadge.className = `status-badge ${variant}`;
    elements.apiStatusText.textContent = text;
  }

  async function refreshHealthStatus() {
    try {
      const health = await window.TranslatorAPI.checkHealth();
      if (typeof health.maxTextLength === 'number' && health.maxTextLength > 0) {
        maxTextLength = health.maxTextLength;
      }

      if (health.apiKeyConfigured === false) {
        setStatusBadge('status-warning', 'API Key Needed');
      } else {
        setStatusBadge('status-online', 'API Connected');
      }
      updateUIState();
    } catch {
      setStatusBadge('status-offline', 'API Offline');
    }
  }

  /* -------------------- Error Banner -------------------- */
  function showError(message) {
    elements.errorMessage.textContent = message;
    elements.errorBanner.classList.remove('hidden');
  }

  function hideError() {
    elements.errorBanner.classList.add('hidden');
    elements.errorMessage.textContent = '';
  }

  /* -------------------- Language & Panel Helpers -------------------- */
  function updateLanguagePlaceholders() {
    const sourceLang = elements.sourceLanguageSelect.value;
    const targetLang = elements.targetLanguageSelect.value;

    if (sourceLang === 'Hindi') {
      elements.sourceText.setAttribute('lang', 'hi');
      elements.sourceText.placeholder = 'यहाँ हिंदी में लिखें...';
    } else {
      elements.sourceText.setAttribute('lang', 'en');
      elements.sourceText.placeholder = 'Type or paste English text here...';
    }

    if (!currentTranslation) {
      elements.outputText.textContent =
        targetLang === 'English'
          ? 'Your English translation will appear here.'
          : 'आपका हिंदी अनुवाद यहाँ दिखाई देगा।';
    }
  }

  function syncLanguageSelectors(changedSide) {
    const sourceVal = elements.sourceLanguageSelect.value;
    const targetVal = elements.targetLanguageSelect.value;

    if (sourceVal === targetVal) {
      if (changedSide === 'source') {
        elements.targetLanguageSelect.value =
          sourceVal === 'Hindi' ? 'English' : 'Hindi';
      } else {
        elements.sourceLanguageSelect.value =
          targetVal === 'English' ? 'Hindi' : 'English';
      }
    }
    updateLanguagePlaceholders();
  }

  function swapLanguages() {
    const prevSource = elements.sourceLanguageSelect.value;
    const prevTarget = elements.targetLanguageSelect.value;

    elements.sourceLanguageSelect.value = prevTarget;
    elements.targetLanguageSelect.value = prevSource;

    if (currentTranslation) {
      const prevInput = elements.sourceText.value;
      elements.sourceText.value = currentTranslation;
      setOutputTranslation(prevInput.trim());
    }

    updateLanguagePlaceholders();
    updateUIState();
  }

  function setOutputTranslation(text) {
    currentTranslation = text || '';
    if (currentTranslation) {
      elements.outputText.textContent = currentTranslation;
      elements.outputText.classList.remove('is-empty');
      elements.outputCharCounter.textContent = `${currentTranslation.length.toLocaleString()} characters`;
    } else {
      elements.outputText.classList.add('is-empty');
      elements.outputCharCounter.textContent = '0 characters';
      updateLanguagePlaceholders();
    }
    updateUIState();
  }

  function updateUIState() {
    const rawValue = elements.sourceText.value;
    const trimmedLength = rawValue.trim().length;
    const rawLength = rawValue.length;
    const exceedsLimit = trimmedLength > maxTextLength;

    elements.charCounter.textContent = `${rawLength.toLocaleString()} / ${maxTextLength.toLocaleString()}`;
    elements.charCounter.classList.toggle('limit-exceeded', exceedsLimit);

    elements.clearInputBtn.disabled = rawLength === 0 || isTranslating;
    elements.clearOutputBtn.disabled = !currentTranslation || isTranslating;
    elements.copyOutputBtn.disabled = !currentTranslation || isTranslating;
    elements.clearBothBtn.disabled =
      (rawLength === 0 && !currentTranslation) || isTranslating;

    elements.translateBtn.disabled =
      isTranslating || trimmedLength === 0 || exceedsLimit;
  }

  function setLoadingState(loading) {
    isTranslating = loading;
    const spinner = elements.translateBtn.querySelector('.btn-spinner');
    const icon = elements.translateBtn.querySelector('.btn-icon');

    if (loading) {
      elements.outputLoading.classList.remove('hidden');
      spinner.classList.remove('hidden');
      icon.classList.add('hidden');
      elements.translateBtnText.textContent = 'Translating...';
    } else {
      elements.outputLoading.classList.add('hidden');
      spinner.classList.add('hidden');
      icon.classList.remove('hidden');
      elements.translateBtnText.textContent = 'Translate';
    }

    elements.sourceLanguageSelect.disabled = loading;
    elements.targetLanguageSelect.disabled = loading;
    elements.swapLanguagesBtn.disabled = loading;
    updateUIState();
  }

  /* -------------------- Translation Execution -------------------- */
  async function handleTranslate() {
    if (isTranslating) return;

    const text = elements.sourceText.value.trim();
    const sourceLanguage = elements.sourceLanguageSelect.value;
    const targetLanguage = elements.targetLanguageSelect.value;

    hideError();

    if (!text) {
      showError('Please enter some text to translate.');
      elements.sourceText.focus();
      return;
    }

    if (text.length > maxTextLength) {
      showError(
        `Input exceeds the maximum length of ${maxTextLength.toLocaleString()} characters.`
      );
      return;
    }

    setLoadingState(true);

    try {
      const result = await window.TranslatorAPI.translateText({
        text,
        sourceLanguage,
        targetLanguage,
      });

      setOutputTranslation(result.translatedText);
      saveHistoryItem({
        sourceText: text,
        translatedText: result.translatedText,
        sourceLanguage,
        targetLanguage,
        createdAt: new Date().toISOString(),
      });
      setStatusBadge('status-online', 'API Connected');
    } catch (error) {
      showError(
        error.message || 'Unable to complete translation. Please try again.'
      );
    } finally {
      setLoadingState(false);
    }
  }

  /* -------------------- Copy & Clear Actions -------------------- */
  async function handleCopy() {
    if (!currentTranslation) return;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(currentTranslation);
      } else {
        const temp = document.createElement('textarea');
        temp.value = currentTranslation;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }

      const copyIcon = elements.copyOutputBtn.querySelector('.icon-copy');
      const checkIcon = elements.copyOutputBtn.querySelector('.icon-check');
      copyIcon.classList.add('hidden');
      checkIcon.classList.remove('hidden');
      elements.copyBtnLabel.textContent = 'Copied!';
      elements.copyOutputBtn.classList.add('copied');

      clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        copyIcon.classList.remove('hidden');
        checkIcon.classList.add('hidden');
        elements.copyBtnLabel.textContent = 'Copy';
        elements.copyOutputBtn.classList.remove('copied');
      }, 1800);
    } catch {
      showError('Failed to copy text to clipboard.');
    }
  }

  function clearInput() {
    elements.sourceText.value = '';
    hideError();
    updateUIState();
    elements.sourceText.focus();
  }

  function clearOutput() {
    setOutputTranslation('');
    hideError();
  }

  function clearBoth() {
    elements.sourceText.value = '';
    setOutputTranslation('');
    hideError();
    elements.sourceText.focus();
  }

  /* -------------------- History (localStorage) -------------------- */
  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveHistoryItem(item) {
    const existing = loadHistory().filter(
      (entry) =>
        !(
          entry.sourceText === item.sourceText &&
          entry.sourceLanguage === item.sourceLanguage &&
          entry.targetLanguage === item.targetLanguage
        )
    );
    const updated = [item, ...existing].slice(0, MAX_HISTORY_ITEMS);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors gracefully
    }
    renderHistory();
  }

  function clearHistory() {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
    renderHistory();
  }

  function formatTimestamp(isoString) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(isoString));
    } catch {
      return '';
    }
  }

  function renderHistory() {
    const history = loadHistory();
    elements.historyList.innerHTML = '';

    if (history.length === 0) {
      elements.historyEmpty.classList.remove('hidden');
      elements.clearHistoryBtn.classList.add('hidden');
      return;
    }

    elements.historyEmpty.classList.add('hidden');
    elements.clearHistoryBtn.classList.remove('hidden');

    const fragment = document.createDocumentFragment();

    history.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';

      const meta = document.createElement('div');
      meta.className = 'history-item-meta';

      const pair = document.createElement('span');
      pair.className = 'history-lang-pair';
      pair.textContent = `${item.sourceLanguage} → ${item.targetLanguage}`;

      const time = document.createElement('span');
      time.textContent = formatTimestamp(item.createdAt);

      meta.appendChild(pair);
      meta.appendChild(time);

      const texts = document.createElement('div');
      texts.className = 'history-item-texts';

      const source = document.createElement('div');
      source.className = 'history-source';
      source.textContent = item.sourceText;

      const target = document.createElement('div');
      target.className = 'history-target';
      target.textContent = item.translatedText;

      texts.appendChild(source);
      texts.appendChild(target);

      btn.appendChild(meta);
      btn.appendChild(texts);

      btn.addEventListener('click', () => {
        elements.sourceLanguageSelect.value = item.sourceLanguage;
        elements.targetLanguageSelect.value = item.targetLanguage;
        elements.sourceText.value = item.sourceText;
        setOutputTranslation(item.translatedText);
        updateLanguagePlaceholders();
        hideError();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      li.appendChild(btn);
      fragment.appendChild(li);
    });

    elements.historyList.appendChild(fragment);
  }

  /* -------------------- Event Listeners & Init -------------------- */
  function bindEvents() {
    elements.themeToggleBtn.addEventListener('click', toggleTheme);
    elements.dismissErrorBtn.addEventListener('click', hideError);

    elements.sourceLanguageSelect.addEventListener('change', () =>
      syncLanguageSelectors('source')
    );
    elements.targetLanguageSelect.addEventListener('change', () =>
      syncLanguageSelectors('target')
    );
    elements.swapLanguagesBtn.addEventListener('click', swapLanguages);

    elements.sourceText.addEventListener('input', () => {
      hideError();
      updateUIState();
    });

    elements.sourceText.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        handleTranslate();
      }
    });

    elements.translateBtn.addEventListener('click', handleTranslate);
    elements.copyOutputBtn.addEventListener('click', handleCopy);
    elements.clearInputBtn.addEventListener('click', clearInput);
    elements.clearOutputBtn.addEventListener('click', clearOutput);
    elements.clearBothBtn.addEventListener('click', clearBoth);
    elements.clearHistoryBtn.addEventListener('click', clearHistory);
  }

  function init() {
    initTheme();
    bindEvents();
    updateLanguagePlaceholders();
    updateUIState();
    renderHistory();
    refreshHealthStatus();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
