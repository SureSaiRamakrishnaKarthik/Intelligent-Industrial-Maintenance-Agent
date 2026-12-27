import type { Request, Response } from 'express';
import { logger } from '../config/logger';
import { AppError } from '../middleware/errorHandler';
import { createComplaintRequestSchema } from '../schemas/complaint.schema';
import { saveComplaint } from '../services/complaint.service';
import { classifyComplaint } from '../services/llm.service';

/**
 * Handles POST /api/complaints:
 * validates input -> classifies via LLM -> stores in PostgreSQL -> returns 201.
 */
export async function createComplaint(
  req: Request,
  res: Response,
): Promise<void> {
  const parsed = createComplaintRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));

    throw new AppError(400, 'INVALID_INPUT', 'Invalid complaint payload', details);
  }

  const { complaint } = parsed.data;
  const classification = await classifyComplaint(complaint);
  const saved = await saveComplaint(complaint, classification);

  logger.info(
    { id: saved.id, category: saved.category, priority: saved.priority },
    'Complaint classified and saved',
  );

  res.status(201).json(saved);
}
