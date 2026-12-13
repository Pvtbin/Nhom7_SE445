import express from 'express';
import cors from 'cors';
import { ZodError } from 'zod';
import { env } from './config/env.js';
import { chatRouter } from './routes/chat.js';
import { budgetsRouter } from './routes/budgets.js';
import { statsRouter } from './routes/stats.js';
import { transactionsRouter } from './routes/transactions.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => {
    const aiConfigured = Boolean(env.cohereApiKey);
    res.json({
      status: 'ok',
      aiMode: aiConfigured ? 'cohere' : 'local',
      model: aiConfigured ? env.cohereModel : null,
      time: new Date().toISOString(),
    });
  });

  app.use('/api/transactions', transactionsRouter);
  app.use('/api/budgets', budgetsRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api', statsRouter);

  app.use((req, res) => {
    res.status(404).json({ error: `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}` });
  });

  app.use((err, req, res, next) => {
    if (err instanceof ZodError) {
      return res.status(400).json({
        error: 'Dữ liệu không hợp lệ',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.') || '(body)',
          message: issue.message,
        })),
      });
    }
    if (err?.name === 'CastError') {
      return res.status(400).json({ error: 'ID không hợp lệ' });
    }
    console.error('[error]', err);
    res.status(500).json({ error: 'Lỗi máy chủ nội bộ' });
  });

  return app;
}
