/**
 * Translator API client module.
 * Handles communication with the Express backend without exposing any credentials.
 */
(function (global) {
  const API_BASE_URL =
    window.location.protocol === 'file:' ||
    (window.location.hostname === 'localhost' &&
      window.location.port &&
      window.location.port !== '5000')
      ? 'http://localhost:5000/api'
      : '/api';

  /**
   * Checks backend health and API configuration status.
   * @returns {Promise<{success: boolean, message: string, apiKeyConfigured?: boolean, maxTextLength?: number}>}
   */
  async function checkHealth() {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        signal: controller.signal,
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data || typeof data.success !== 'boolean') {
        throw new Error('Invalid health response from server.');
      }

      return data;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Sends text to the backend /api/translate endpoint.
   * @param {object} payload
   * @param {string} payload.text
   * @param {string} payload.sourceLanguage
   * @param {string} payload.targetLanguage
   * @returns {Promise<{success: boolean, translatedText: string}>}
   */
  async function translateText({ text, sourceLanguage, targetLanguage }) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);

    let response;
    try {
      response = await fetch(`${API_BASE_URL}/translate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          sourceLanguage,
          targetLanguage,
        }),
        signal: controller.signal,
      });
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error(
          'Translation request timed out. Please try again with shorter text.'
        );
      }
      throw new Error(
        'Cannot connect to the translation server. Make sure the backend is running on port 5000.'
      );
    } finally {
      clearTimeout(timeoutId);
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error('Received an invalid response from the server.');
    }

    if (!response.ok || !data || data.success !== true) {
      const errorMessage =
        data && typeof data.error === 'string' && data.error.trim()
          ? data.error
          : `Translation failed (status ${response.status}).`;
      throw new Error(errorMessage);
    }

    if (typeof data.translatedText !== 'string') {
      throw new Error('Server response is missing translated text.');
    }

    return data;
  }

  global.TranslatorAPI = {
    checkHealth,
    translateText,
  };
})(window);
