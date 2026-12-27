import { Router } from 'express';
import { createComplaint } from '../controllers/complaint.controller';

export const complaintRouter = Router();

complaintRouter.post('/', createComplaint);
