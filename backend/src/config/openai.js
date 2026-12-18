const OpenAI = require('openai');

const PLACEHOLDER_KEYS = new Set([
  '',
  'your_openai_api_key',
  'your-openai-api-key',
  'sk-your-key-here',
]);

let cachedClient = null;
let cachedKey = null;

/**
 * Custom application error carrying an HTTP status code safe for client display.
 */
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}

/**
 * Returns the configured OpenAI model name from environment variables.
 */
function getModelName() {
  const model = process.env.OPENAI_MODEL && process.env.OPENAI_MODEL.trim();
  return model || 'gpt-4o-mini';
}

/**
 * Returns the maximum permitted input character length.
 */
function getMaxTextLength() {
  const parsed = Number.parseInt(process.env.MAX_TEXT_LENGTH, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5000;
}

/**
 * Checks whether an OpenAI API key appears to be configured on the server.
 * Never returns or logs the key value itself.
 */
function isApiKeyConfigured() {
  const rawKey = (process.env.OPENAI_API_KEY || '').trim();
  return !PLACEHOLDER_KEYS.has(rawKey);
}

/**
 * Lazily initializes and returns the official OpenAI SDK client.
 * Throws a user-friendly AppError if the API key is missing.
 */
function getOpenAIClient() {
  if (!isApiKeyConfigured()) {
    throw new AppError(
      'OpenAI API key is not configured. Please add your OPENAI_API_KEY in backend/.env and restart the server.',
      503
    );
  }

  const currentKey = process.env.OPENAI_API_KEY.trim();
  if (!cachedClient || cachedKey !== currentKey) {
    cachedClient = new OpenAI({
      apiKey: currentKey,
      timeout: 30000,
      maxRetries: 1,
    });
    cachedKey = currentKey;
  }

  return cachedClient;
}

module.exports = {
  AppError,
  getModelName,
  getMaxTextLength,
  isApiKeyConfigured,
  getOpenAIClient,
};
