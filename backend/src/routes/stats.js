import { Router } from 'express';
import { getAvailableMonths, getMonthSummary } from '../services/analytics.js';
import { getInsights } from '../services/insights.js';
import { currentMonthVN, isValidMonth } from '../utils/dates.js';

export const statsRouter = Router();

statsRouter.get('/summary', async (req, res) => {
  const month = req.query.month || currentMonthVN();
  if (!isValidMonth(month)) {
    return res.status(400).json({ error: 'month phải có định dạng YYYY-MM' });
  }
  res.json(await getMonthSummary(month));
});

statsRouter.get('/insights', async (req, res) => {
  const month = req.query.month || currentMonthVN();
  if (!isValidMonth(month)) {
    return res.status(400).json({ error: 'month phải có định dạng YYYY-MM' });
  }
  res.json(await getInsights(month));
});

statsRouter.get('/months', async (req, res) => {
  res.json({ months: await getAvailableMonths() });
});
