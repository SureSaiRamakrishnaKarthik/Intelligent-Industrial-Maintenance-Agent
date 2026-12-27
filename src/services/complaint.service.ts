import { pool } from '../config/db';
import type {
  ComplaintClassification,
  ComplaintRecord,
} from '../schemas/complaint.schema';

/**
 * Persists a complaint and its validated LLM classification using
 * a parameterized SQL query to prevent SQL injection.
 */
export async function saveComplaint(
  complaint: string,
  classification: ComplaintClassification,
): Promise<ComplaintRecord> {
  const query = `
    INSERT INTO complaints (complaint, category, priority, reason)
    VALUES ($1, $2, $3, $4)
    RETURNING id, complaint, category, priority, reason, created_at
  `;

  const values = [
    complaint,
    classification.category,
    classification.priority,
    classification.reason,
  ];

  const result = await pool.query<ComplaintRecord>(query, values);
  const row = result.rows[0];

  if (!row) {
    throw new Error('PostgreSQL INSERT did not return the created complaint row');
  }

  return row;
}
