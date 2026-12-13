import { Router } from 'express';
import { z } from 'zod';
import { Transaction } from '../models/Transaction.js';
import { parseQuickText } from '../services/quickParse.js';
import { isValidDate, parseDateInput } from '../utils/dates.js';

export const transactionsRouter = Router();

const dateField = z.union([z.string(), z.date()]).transform((value, ctx) => {
  const parsed = parseDateInput(value);
  if (!isValidDate(parsed)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Ngày không hợp lệ, dùng định dạng YYYY-MM-DD',
    });
    return undefined;
  }
  return parsed;
});

const amountField = z.coerce
  .number()
  .min(0.01, { message: 'Số tiền phải lớn hơn 0' })
  .max(1_000_000_000_000, { message: 'Số tiền quá lớn' });

const createSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: amountField,
  category: z
    .string()
    .trim()
    .min(1, { message: 'Danh mục không được để trống' })
    .max(40, { message: 'Danh mục tối đa 40 ký tự' }),
  note: z.string().trim().max(200).optional().default(''),
  date: dateField.optional(),
});

const updateSchema = z.object({
  type: z.enum(['income', 'expense']).optional(),
  amount: amountField.optional(),
  category: z.string().trim().min(1).max(40).optional(),
  note: z.string().trim().max(200).optional(),
  date: dateField.optional(),
});

const listQuerySchema = z.object({
  type: z.enum(['income', 'expense']).optional(),
  category: z.string().trim().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
  offset: z.coerce.number().int().min(0).default(0),
});

function cleanQuery(query) {
  return Object.fromEntries(
    Object.entries(query).filter(([, value]) => value !== '' && value !== undefined),
  );
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function endOfDay(text) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return new Date(`${text}T23:59:59.999+07:00`);
  }
  return parseDateInput(text);
}

transactionsRouter.get('/', async (req, res) => {
  const query = listQuerySchema.parse(cleanQuery(req.query));
  const filter = {};

  if (query.type) filter.type = query.type;
  if (query.category) filter.category = query.category;
  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ note: regex }, { category: regex }];
  }
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) filter.date.$gte = parseDateInput(query.from);
    if (query.to) filter.date.$lte = endOfDay(query.to);
  }

  const [docs, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip(query.offset)
      .limit(query.limit),
    Transaction.countDocuments(filter),
  ]);

  res.json({
    items: docs.map((doc) => doc.toJSON()),
    total,
    limit: query.limit,
    offset: query.offset,
  });
});

transactionsRouter.get('/categories', async (req, res) => {
  const rows = await Transaction.aggregate([
    { $group: { _id: { category: '$category', type: '$type' } } },
    { $sort: { '_id.type': 1, '_id.category': 1 } },
  ]);
  res.json(rows.map((row) => row._id));
});

transactionsRouter.post('/quick-parse', (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) {
    return res.status(400).json({ error: 'Thiếu nội dung cần phân tích' });
  }
  if (text.length > 200) {
    return res.status(400).json({ error: 'Nội dung tối đa 200 ký tự' });
  }
  res.json(parseQuickText(text));
});

transactionsRouter.post('/', async (req, res) => {
  const data = createSchema.parse(req.body);
  const doc = await Transaction.create(data);
  res.status(201).json(doc.toJSON());
});

transactionsRouter.put('/:id', async (req, res) => {
  const data = updateSchema.parse(req.body);
  if (Object.keys(data).length === 0) {
    return res.status(400).json({ error: 'Không có trường nào để cập nhật' });
  }
  const updated = await Transaction.findByIdAndUpdate(req.params.id, data, {
    new: true,
    runValidators: true,
  });
  if (!updated) {
    return res.status(404).json({ error: 'Không tìm thấy giao dịch' });
  }
  res.json(updated.toJSON());
});

transactionsRouter.delete('/:id', async (req, res) => {
  const deleted = await Transaction.findByIdAndDelete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Không tìm thấy giao dịch' });
  }
  res.status(204).end();
});
