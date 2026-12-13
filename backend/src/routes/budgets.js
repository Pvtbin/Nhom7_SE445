import { Router } from 'express';
import { z } from 'zod';
import {
  deleteBudget,
  getBudgetOverview,
  setBudget,
} from '../services/budgets.js';
import { currentMonthVN, isValidMonth } from '../utils/dates.js';

export const budgetsRouter = Router();

const monthField = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month phải có định dạng YYYY-MM' });

const budgetSchema = z.object({
  month: monthField,
  category: z
    .string()
    .trim()
    .min(1, { message: 'Danh mục không được để trống' })
    .max(40, { message: 'Danh mục tối đa 40 ký tự' }),
  limit: z.coerce
    .number()
    .min(1, { message: 'Hạn mức phải lớn hơn 0' })
    .max(1_000_000_000_000, { message: 'Hạn mức quá lớn' }),
});

budgetsRouter.get('/', async (req, res) => {
  const month = req.query.month || currentMonthVN();
  if (!isValidMonth(month)) {
    return res.status(400).json({ error: 'month phải có định dạng YYYY-MM' });
  }
  res.json(await getBudgetOverview(month));
});

budgetsRouter.post('/', async (req, res) => {
  const payload = budgetSchema.parse(req.body);
  res.json(await setBudget(payload));
});

budgetsRouter.delete('/:id', async (req, res) => {
  const removed = await deleteBudget(req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Không tìm thấy ngân sách' });
  }
  res.status(204).end();
});
