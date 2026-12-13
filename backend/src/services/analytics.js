import { Transaction } from '../models/Transaction.js';
import {
  formatDateShortVN,
  formatDateVN,
  lastMonths,
  monthLabel,
  monthRange,
} from '../utils/dates.js';

function toPlain(doc) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    amount: doc.amount,
    category: doc.category,
    note: doc.note ?? '',
    date: doc.date,
    dateLabel: formatDateShortVN(doc.date),
    dateISO: formatDateVN(doc.date),
  };
}

export async function getMonthSummary(month) {
  const { from, to } = monthRange(month);
  const match = { date: { $gte: from, $lt: to } };

  const [totalsAgg, categoryAgg, dailyAgg, topExpenses] = await Promise.all([
    Transaction.aggregate([
      { $match: match },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { category: '$category', type: '$type' },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            day: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$date',
                timezone: '+07:00',
              },
            },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.day': 1 } },
    ]),
    Transaction.find({ ...match, type: 'expense' })
      .sort({ amount: -1, date: -1 })
      .limit(5)
      .lean(),
  ]);

  const totals = {
    income: 0,
    expense: 0,
    incomeCount: 0,
    expenseCount: 0,
    transactionCount: 0,
  };
  for (const row of totalsAgg) {
    totals[row._id] = Math.round(row.total);
    totals[`${row._id}Count`] = row.count;
    totals.transactionCount += row.count;
  }
  const balance = totals.income - totals.expense;
  const savingsRate =
    totals.income > 0 ? Number(((balance / totals.income) * 100).toFixed(1)) : null;

  const byCategory = categoryAgg.map((row) => {
    const typeTotal = totals[row._id.type] || 0;
    return {
      category: row._id.category,
      type: row._id.type,
      total: Math.round(row.total),
      count: row.count,
      share: typeTotal > 0 ? Number(((row.total / typeTotal) * 100).toFixed(1)) : 0,
    };
  });

  const dailyMap = new Map();
  for (const row of dailyAgg) {
    const day = row._id.day;
    if (!dailyMap.has(day)) dailyMap.set(day, { date: day, income: 0, expense: 0 });
    dailyMap.get(day)[row._id.type] = Math.round(row.total);
  }
  const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  return {
    month,
    label: monthLabel(month),
    range: { from: from.toISOString(), to: to.toISOString() },
    totals: {
      income: totals.income,
      expense: totals.expense,
      incomeCount: totals.incomeCount,
      expenseCount: totals.expenseCount,
      balance,
      savingsRate,
      transactionCount: totals.transactionCount,
    },
    byCategory,
    daily,
    topExpenses: topExpenses.map(toPlain),
  };
}

export async function getMonthlyTrend(month, count = 6) {
  const months = lastMonths(month, count);
  const { from } = monthRange(months[0]);
  const { to } = monthRange(months[months.length - 1]);

  const rows = await Transaction.aggregate([
    { $match: { date: { $gte: from, $lt: to } } },
    {
      $group: {
        _id: {
          month: {
            $dateToString: { format: '%Y-%m', date: '$date', timezone: '+07:00' },
          },
          type: '$type',
        },
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  const map = new Map(
    months.map((m) => [m, { month: m, label: monthLabel(m), income: 0, expense: 0, count: 0 }]),
  );
  for (const row of rows) {
    const entry = map.get(row._id.month);
    if (!entry) continue;
    entry[row._id.type] = Math.round(row.total);
    entry.count += row.count;
  }
  return months.map((m) => map.get(m));
}

export async function getAllTimeTotals() {
  const rows = await Transaction.aggregate([
    { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const result = { income: 0, expense: 0, transactionCount: 0 };
  for (const row of rows) {
    result[row._id] = Math.round(row.total);
    result.transactionCount += row.count;
  }
  result.balance = result.income - result.expense;
  return result;
}

export async function getRecentTransactions(limit = 40) {
  const docs = await Transaction.find()
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  return docs.map(toPlain);
}

export async function getAvailableMonths(limit = 24) {
  const rows = await Transaction.aggregate([
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$date', timezone: '+07:00' } },
      },
    },
    { $sort: { _id: -1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => row._id);
}
