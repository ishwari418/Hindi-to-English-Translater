const {
  AppError,
  getModelName,
  getOpenAIClient,
} = require('../config/openai');

const SUPPORTED_LANGUAGES = ['Hindi', 'English'];

const SYSTEM_INSTRUCTIONS = {
  'Hindi->English':
    'You are an expert Hindi-to-English translator. Translate the provided Hindi text into accurate, natural, grammatically correct English. Preserve the original meaning, tone, context, and intent. Do not summarize, explain, or add information. Return only the English translation.',
  'English->Hindi':
    'You are an expert English-to-Hindi translator. Translate the provided English text into accurate, natural, grammatically correct Hindi using Devanagari script. Preserve the original meaning, tone, context, and intent. Do not summarize, explain, or add information. Return only the Hindi translation.',
};

/**
 * Maps OpenAI SDK / network failures into safe, user-facing AppErrors
 * without exposing API keys, raw headers, or internal stack traces.
 */
function mapOpenAIError(error) {
  if (error instanceof AppError) {
    return error;
  }

  const status = error?.status || error?.statusCode;
  const code = error?.code || error?.error?.code;
  const type = error?.type || error?.error?.type;

  if (status === 401 || code === 'invalid_api_key') {
    return new AppError(
      'Invalid OpenAI API key. Please verify OPENAI_API_KEY in backend/.env and restart the server.',
      401
    );
  }

  if (code === 'insufficient_quota' || type === 'insufficient_quota') {
    return new AppError(
      'OpenAI API quota exceeded or insufficient credits. Please check your OpenAI billing settings.',
      429
    );
  }

  if (status === 429) {
    return new AppError(
      'OpenAI rate limit reached. Please wait a few seconds and try again.',
      429
    );
  }

  if (status === 404 || code === 'model_not_found') {
    return new AppError(
      'The configured OpenAI model was not found or is unavailable. Please check OPENAI_MODEL in backend/.env.',
      400
    );
  }

  if (status === 400) {
    return new AppError(
      'The translation request could not be processed by the AI model. Please shorten or adjust your input.',
      400
    );
  }

  if (
    error?.name === 'APIConnectionError' ||
    error?.name === 'APIConnectionTimeoutError' ||
    code === 'ENOTFOUND' ||
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT'
  ) {
    return new AppError(
      'Could not connect to the OpenAI service. Please check your internet connection and try again.',
      503
    );
  }

  return new AppError(
    'Translation failed due to an upstream AI service error. Please try again shortly.',
    502
  );
}

/**
 * Translates text between supported languages using the OpenAI Chat Completions API.
 *
 * @param {object} params
 * @param {string} params.text
 * @param {string} params.sourceLanguage
 * @param {string} params.targetLanguage
 * @returns {Promise<string>}
 */
async function translateText({ text, sourceLanguage, targetLanguage }) {
  const pairKey = `${sourceLanguage}->${targetLanguage}`;
  const systemPrompt = SYSTEM_INSTRUCTIONS[pairKey];

  if (!systemPrompt) {
    throw new AppError(
      `Unsupported language pair: ${sourceLanguage} to ${targetLanguage}.`,
      400
    );
  }

  const client = getOpenAIClient();
  const model = getModelName();

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: text,
        },
      ],
    });

    const translatedText = completion?.choices?.[0]?.message?.content?.trim();

    if (!translatedText) {
      throw new AppError(
        'The AI model returned an empty translation. Please try again.',
        502
      );
    }

    return translatedText;
  } catch (error) {
    throw mapOpenAIError(error);
  }
}

module.exports = {
  SUPPORTED_LANGUAGES,
  translateText,
};
