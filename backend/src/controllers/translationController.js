const {
  AppError,
  getMaxTextLength,
  isApiKeyConfigured,
} = require('../config/openai');
const {
  SUPPORTED_LANGUAGES,
  translateText,
} = require('../services/translationService');

/**
 * Normalizes language input (e.g., "hindi" -> "Hindi").
 */
function normalizeLanguage(value, fallback) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim().toLowerCase();
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.toLowerCase() === trimmed) || null
  );
}

/**
 * GET /api/health
 * Returns API health status without exposing any sensitive configuration.
 */
function healthCheck(_req, res) {
  return res.status(200).json({
    success: true,
    message: 'Translation API is running',
    apiKeyConfigured: isApiKeyConfigured(),
    maxTextLength: getMaxTextLength(),
  });
}

/**
 * POST /api/translate
 * Validates input and returns the translated text.
 */
async function translate(req, res) {
  try {
    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new AppError('Invalid request body. Expected a JSON object.', 400);
    }

    const { text, sourceLanguage, targetLanguage } = body;

    if (typeof text !== 'string') {
      throw new AppError('The "text" field must be a string.', 400);
    }

    const trimmedText = text.trim();
    if (!trimmedText) {
      throw new AppError('Please enter some text to translate.', 400);
    }

    const maxLength = getMaxTextLength();
    if (trimmedText.length > maxLength) {
      throw new AppError(
        `Input text exceeds the maximum allowed length of ${maxLength.toLocaleString()} characters.`,
        400
      );
    }

    const normalizedSource = normalizeLanguage(sourceLanguage, 'Hindi');
    const normalizedTarget = normalizeLanguage(targetLanguage, 'English');

    if (!normalizedSource || !normalizedTarget) {
      throw new AppError(
        `Supported languages are: ${SUPPORTED_LANGUAGES.join(', ')}.`,
        400
      );
    }

    if (normalizedSource === normalizedTarget) {
      throw new AppError(
        'Source language and target language must be different.',
        400
      );
    }

    const translatedText = await translateText({
      text: trimmedText,
      sourceLanguage: normalizedSource,
      targetLanguage: normalizedTarget,
    });

    return res.status(200).json({
      success: true,
      translatedText,
    });
  } catch (error) {
    const statusCode = error instanceof AppError ? error.statusCode : 500;
    const message =
      error instanceof AppError
        ? error.message
        : 'An unexpected server error occurred. Please try again.';

    return res.status(statusCode).json({
      success: false,
      error: message,
    });
  }
}

module.exports = {
  healthCheck,
  translate,
};
