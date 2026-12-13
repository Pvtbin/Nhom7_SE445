import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  getAllTimeTotals,
  getMonthlyTrend,
  getMonthSummary,
  getRecentTransactions,
} from '../services/analytics.js';
import { buildFinanceContext } from '../services/aiContext.js';
import { getBudgetOverview } from '../services/budgets.js';
import { askSynBot } from '../services/synbot.js';
import { currentMonthVN, previousMonth, todayVN } from '../utils/dates.js';

export const chatRouter = Router();

const chatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, { message: 'Câu hỏi không được để trống' })
    .max(1000, { message: 'Câu hỏi tối đa 1000 ký tự' }),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month phải có định dạng YYYY-MM' })
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .max(12)
    .optional()
    .default([]),
});

chatRouter.post('/', async (req, res) => {
  const { message, history, month: requestedMonth } = chatSchema.parse(req.body);

  const month = requestedMonth || currentMonthVN();
  const [current, previous, trend, recent, allTime, budgets] = await Promise.all([
    getMonthSummary(month),
    getMonthSummary(previousMonth(month)),
    getMonthlyTrend(month, 6),
    getRecentTransactions(40),
    getAllTimeTotals(),
    getBudgetOverview(month),
  ]);

  const context = buildFinanceContext({
    today: todayVN(),
    current,
    previous,
    trend,
    recent,
    budgets,
    allTime,
  });

  const result = await askSynBot({
    apiKey: env.cohereApiKey,
    model: env.cohereModel,
    question: message,
    history,
    context,
    summaries: { current, previous, recent, budgets },
  });

  res.json({
    ...result,
    context: {
      ...context.stats,
      text: context.text,
    },
  });
});
