/* ============================================================
   AI Requirements Studio — Main App Orchestration
   ============================================================ */

(function () {
  'use strict';

  // --- Instances ---
  const aiEngine  = new AIEngine();
  const exporter  = new Exporter();

  // --- State ---
  let currentMarkdown = '';
  let isGenerating = false;

  // --- Model Options ---
  const MODEL_OPTIONS = {
    openai: [
      { value: 'gpt-4o',      label: 'GPT-4o (Recommended)' },
      { value: 'gpt-4o-mini',  label: 'GPT-4o Mini' },
      { value: 'gpt-4.1',     label: 'GPT-4.1' },
      { value: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
      { value: 'gpt-4.1-nano', label: 'GPT-4.1 Nano' },
      { value: 'o3-mini',     label: 'o3-mini' },
    ],
    gemini: [
      { value: 'gemini-2.5-flash',  label: 'Gemini 2.5 Flash (Recommended)' },
      { value: 'gemini-2.5-pro',    label: 'Gemini 2.5 Pro' },
      { value: 'gemini-2.0-flash',  label: 'Gemini 2.0 Flash' },
    ],
    claude: [
      { value: 'claude-3-7-sonnet-latest',  label: 'Claude 3.7 Sonnet (Recommended)' },
      { value: 'claude-3-5-sonnet-latest',  label: 'Claude 3.5 Sonnet' },
      { value: 'claude-3-5-haiku-latest',   label: 'Claude 3.5 Haiku' },
      { value: 'claude-3-opus-latest',      label: 'Claude 3 Opus' },
    ],
  };

  const API_KEY_HINTS = {
    openai: 'Get your key from <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">OpenAI Dashboard</a>',
    gemini: 'Get your key from <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>',
    claude: 'Get your key from <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">Anthropic Console</a>',
  };

  // ============================
  //  INITIALIZATION
  // ============================
  document.addEventListener('DOMContentLoaded', () => {
    cacheDom();
    loadSettingsIntoModal();
    bindEvents();
    updateModeIndicator();
  });

  // --- DOM References ---
  let dom = {};

  function cacheDom() {
    dom = {
      // Input
      userStory:      document.getElementById('user-story'),
      changeRequests: document.getElementById('change-requests'),
      generateBtn:    document.getElementById('generate-btn'),
      modeBadge:      document.getElementById('mode-badge'),

      // Output
      outputPreview:  document.getElementById('output-preview'),
      emptyState:     document.getElementById('empty-state'),
      exportBar:      document.getElementById('export-bar'),

      // Export buttons
      copyBtn:        document.getElementById('copy-btn'),
      downloadDocx:   document.getElementById('download-docx-btn'),
      downloadMd:     document.getElementById('download-md-btn'),
      downloadPdf:    document.getElementById('download-pdf-btn'),

      // Settings
      settingsBtn:    document.getElementById('settings-btn'),
      settingsModal:  document.getElementById('settings-modal'),
      modalCloseBtn:  document.getElementById('modal-close-btn'),
      settingsSaveBtn:document.getElementById('settings-save-btn'),
      providerSelect: document.getElementById('setting-provider'),
      apiKeyInput:    document.getElementById('setting-api-key'),
      modelSelect:    document.getElementById('setting-model'),
      apiKeyHint:     document.getElementById('api-key-hint'),
    };
  }

  // ============================
  //  EVENT BINDINGS
  // ============================
  function bindEvents() {
    // Generate
    dom.generateBtn.addEventListener('click', handleGenerate);

    // Mode badge auto-update
    dom.changeRequests.addEventListener('input', debounce(updateModeIndicator, 200));

    // Export buttons
    dom.copyBtn.addEventListener('click', () => exporter.copyToClipboard(currentMarkdown));
    dom.downloadDocx.addEventListener('click', () => exporter.downloadDocx(currentMarkdown));
    dom.downloadMd.addEventListener('click', () => exporter.downloadMarkdown(currentMarkdown));
    dom.downloadPdf.addEventListener('click', () => exporter.downloadPdf(dom.outputPreview));

    // Settings modal
    dom.settingsBtn.addEventListener('click', openSettings);
    dom.modalCloseBtn.addEventListener('click', closeSettings);
    dom.settingsSaveBtn.addEventListener('click', handleSaveSettings);
    dom.settingsModal.addEventListener('click', (e) => {
      if (e.target === dom.settingsModal) closeSettings();
    });

    // Provider change → update model options
    dom.providerSelect.addEventListener('change', () => {
      populateModelOptions(dom.providerSelect.value);
      updateApiKeyHint(dom.providerSelect.value);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSettings();
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleGenerate();
    });
  }

  // ============================
  //  GENERATE
  // ============================
  async function handleGenerate() {
    if (isGenerating) return;

    const userStory = dom.userStory.value.trim();
    if (!userStory) {
      showToast('Please paste a User Story before generating.', 'warning');
      dom.userStory.focus();
      return;
    }

    const settings = getSettings();
    if (!settings.apiKey) {
      showToast('Please configure your API key in Settings first.', 'warning');
      openSettings();
      return;
    }

    const changeRequests = dom.changeRequests.value.trim();

    setLoading(true);
    currentMarkdown = '';

    aiEngine.generate(
      userStory,
      changeRequests,
      // onChunk — progressive rendering
      (fullTextSoFar) => {
        currentMarkdown = fullTextSoFar;
        dom.outputPreview.innerHTML = renderMarkdown(fullTextSoFar);
        dom.outputPreview.classList.add('streaming-cursor');
        // Auto-scroll to bottom during streaming
        dom.outputPreview.scrollTop = dom.outputPreview.scrollHeight;
      },
      // onComplete
      (finalText) => {
        currentMarkdown = finalText;
        dom.outputPreview.innerHTML = renderMarkdown(finalText);
        dom.outputPreview.classList.remove('streaming-cursor');
        setLoading(false);
        showToast('Document generated successfully!', 'success');
      },
      // onError
      (error) => {
        setLoading(false);
        dom.outputPreview.classList.remove('streaming-cursor');
        showToast(error.message || 'An error occurred during generation.', 'error');
        console.error('Generation error:', error);
      }
    );
  }

  // ============================
  //  UI STATE MANAGEMENT
  // ============================
  function setLoading(loading) {
    isGenerating = loading;
    dom.generateBtn.disabled = loading;

    if (loading) {
      dom.generateBtn.querySelector('.btn-text').textContent = 'Generating...';
      dom.generateBtn.querySelector('.btn-icon').textContent = '⏳';
      dom.exportBar.classList.add('hidden');
      // Clear empty state and show loading indicator
      dom.outputPreview.innerHTML = `
        <div class="loading-indicator">
          <div class="loading-dots">
            <span></span><span></span><span></span>
          </div>
          <p class="loading-text">Analyzing and generating your document...</p>
        </div>
      `;
    } else {
      dom.generateBtn.querySelector('.btn-text').textContent = 'Generate';
      dom.generateBtn.querySelector('.btn-icon').textContent = '⚡';
      if (currentMarkdown) {
        dom.exportBar.classList.remove('hidden');
      }
    }
  }

  function updateModeIndicator() {
    const cr = dom.changeRequests.value.trim();
    const mode = aiEngine.detectMode(cr);

    dom.modeBadge.classList.remove('hidden', 'badge-rewrite', 'badge-merge');

    if (mode === 'merge') {
      dom.modeBadge.textContent = '🔀 Merge Mode';
      dom.modeBadge.classList.add('badge-merge');
    } else {
      dom.modeBadge.textContent = '✏️ Rewrite Mode';
      dom.modeBadge.classList.add('badge-rewrite');
    }
  }

  // ============================
  //  SETTINGS
  // ============================
  function openSettings() {
    loadSettingsIntoModal();
    dom.settingsModal.classList.add('active');
    dom.apiKeyInput.focus();
  }

  function closeSettings() {
    dom.settingsModal.classList.remove('active');
  }

  function loadSettingsIntoModal() {
    const settings = getSettings();
    dom.providerSelect.value = settings.provider || 'openai';
    dom.apiKeyInput.value = settings.apiKey || '';
    populateModelOptions(settings.provider || 'openai', settings.model);
    updateApiKeyHint(settings.provider || 'openai');
  }

  function handleSaveSettings() {
    const settings = {
      provider: dom.providerSelect.value,
      apiKey:   dom.apiKeyInput.value.trim(),
      model:    dom.modelSelect.value,
    };

    if (!settings.apiKey) {
      showToast('Please enter your API key.', 'warning');
      dom.apiKeyInput.focus();
      return;
    }

    saveSettings(settings);
    closeSettings();
    showToast('Settings saved!', 'success');
  }

  function populateModelOptions(provider, selectedModel) {
    const options = MODEL_OPTIONS[provider] || MODEL_OPTIONS.openai;
    dom.modelSelect.innerHTML = '';

    options.forEach(opt => {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      if (selectedModel && opt.value === selectedModel) {
        option.selected = true;
      }
      dom.modelSelect.appendChild(option);
    });
  }

  function updateApiKeyHint(provider) {
    dom.apiKeyHint.innerHTML = API_KEY_HINTS[provider] || API_KEY_HINTS.openai;
  }

})();
