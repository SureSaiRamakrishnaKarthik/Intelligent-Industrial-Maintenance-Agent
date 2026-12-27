import OpenAI, { APIError, APIConnectionTimeoutError } from 'openai';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../middleware/errorHandler';
import { CLASSIFY_COMPLAINT_SYSTEM_PROMPT } from '../prompts/classifyComplaint';
import {
  classificationSchema,
  type ComplaintClassification,
} from '../schemas/complaint.schema';

// Provider-agnostic OpenAI-compatible client configured solely via env vars.
const llmClient = new OpenAI({
  apiKey: env.LLM_API_KEY,
  baseURL: env.LLM_BASE_URL,
  timeout: env.LLM_TIMEOUT_MS,
  // Disable automatic SDK retries so timeout behavior stays predictable.
  maxRetries: 0,
});

/**
 * Sends a maintenance complaint to the configured LLM and returns
 * a Zod-validated classification object.
 */
export async function classifyComplaint(
  complaint: string,
): Promise<ComplaintClassification> {
  let rawContent: string | null | undefined;

  try {
    const completion = await llmClient.chat.completions.create({
      model: env.LLM_MODEL,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: CLASSIFY_COMPLAINT_SYSTEM_PROMPT },
        { role: 'user', content: complaint },
      ],
    });

    rawContent = completion.choices[0]?.message?.content;
  } catch (err: unknown) {
    if (err instanceof APIConnectionTimeoutError) {
      logger.error({ timeoutMs: env.LLM_TIMEOUT_MS }, 'LLM request timed out');
      throw new AppError(
        504,
        'LLM_TIMEOUT',
        'The classification service timed out. Please try again.',
      );
    }

    if (err instanceof APIError) {
      logger.error(
        { status: err.status, code: err.code, message: err.message },
        'LLM API returned an error',
      );
      throw new AppError(
        502,
        'LLM_API_ERROR',
        'Failed to classify complaint due to an upstream AI provider error.',
      );
    }

    logger.error({ err }, 'Unexpected error while calling LLM provider');
    throw new AppError(
      502,
      'LLM_API_ERROR',
      'Failed to reach the classification service.',
    );
  }

  if (!rawContent || rawContent.trim().length === 0) {
    logger.warn('LLM returned an empty response');
    throw new AppError(
      502,
      'INVALID_LLM_RESPONSE',
      'The AI provider returned an empty classification response.',
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    logger.warn({ rawContent }, 'LLM response was not valid JSON');
    throw new AppError(
      502,
      'INVALID_LLM_RESPONSE',
      'The AI provider returned malformed JSON.',
    );
  }

  const validated = classificationSchema.safeParse(parsedJson);
  if (!validated.success) {
    logger.warn(
      { issues: validated.error.issues, rawContent },
      'LLM response failed schema validation',
    );
    throw new AppError(
      502,
      'INVALID_LLM_RESPONSE',
      'The AI provider returned a classification that failed validation.',
    );
  }

  return validated.data;
}
