import { z } from 'zod';

export const complaintCategorySchema = z.enum([
  'Electrical',
  'Mechanical',
  'Sensor',
  'Unknown',
]);

export const complaintPrioritySchema = z.enum(['Low', 'Medium', 'High']);

/**
 * Validates incoming HTTP request bodies for POST /api/complaints.
 */
export const createComplaintRequestSchema = z.object({
  complaint: z
    .string()
    .trim()
    .min(1, 'complaint is required')
    .max(2000, 'complaint must be at most 2000 characters'),
});

/**
 * Validates the structured JSON returned by the LLM.
 * Rejects hallucinated categories/priorities or missing fields before DB storage.
 */
export const classificationSchema = z.object({
  category: complaintCategorySchema,
  priority: complaintPrioritySchema,
  reason: z
    .string()
    .trim()
    .min(1, 'reason is required')
    .max(1000, 'reason must be at most 1000 characters'),
});

export type ComplaintCategory = z.infer<typeof complaintCategorySchema>;
export type ComplaintPriority = z.infer<typeof complaintPrioritySchema>;
export type CreateComplaintRequest = z.infer<typeof createComplaintRequestSchema>;
export type ComplaintClassification = z.infer<typeof classificationSchema>;

export interface ComplaintRecord {
  id: string;
  complaint: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  reason: string;
  created_at: Date;
}
