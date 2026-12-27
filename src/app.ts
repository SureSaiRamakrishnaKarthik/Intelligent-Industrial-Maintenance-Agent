import express, { type Request, type Response } from 'express';
import { checkDatabaseConnection } from './config/db';
import { errorHandler } from './middleware/errorHandler';
import { complaintRouter } from './routes/complaint.routes';

export const app = express();

// Parse incoming JSON request bodies.
app.use(express.json());

// Basic health endpoint reporting generic service and database status only.
app.get('/health', async (_req: Request, res: Response) => {
  const isDatabaseHealthy = await checkDatabaseConnection();

  if (!isDatabaseHealthy) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
    });
    return;
  }

  res.status(200).json({
    status: 'ok',
    database: 'connected',
  });
});

app.use('/api/complaints', complaintRouter);

// Register global error handler after all routes.
app.use(errorHandler);
