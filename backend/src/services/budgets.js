import { Budget } from '../models/Budget.js';
import { Transaction } from '../models/Transaction.js';
import { monthLabel, monthRange } from '../utils/dates.js';

const WARNING_PERCENT = 80;

function round(value) {
  return Math.round(value);
}

export async function getBudgetOverview(month) {
  const { from, to } = monthRange(month);

  const [documents, spendRows] = await Promise.all([
    Budget.find({ month }).sort({ category: 1 }).lean(),
    Transaction.aggregate([
      { $match: { type: 'expense', date: { $gte: from, $lt: to } } },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);

  const spending = new Map(
    spendRows.map((row) => [row._id, { total: round(row.total), count: row.count }]),
  );

  const budgets = documents.map((doc) => {
    const spent = spending.get(doc.category)?.total ?? 0;
    const count = spending.get(doc.category)?.count ?? 0;
    const percent = doc.limit > 0 ? Number(((spent / doc.limit) * 100).toFixed(1)) : 0;
    const status =
      spent > doc.limit ? 'exceeded' : percent >= WARNING_PERCENT ? 'warning' : 'ok';

    return {
      id: doc._id.toString(),
      month: doc.month,
      category: doc.category,
      limit: doc.limit,
      spent,
      count,
      remaining: doc.limit - spent,
      percent,
      status,
    };
  });

  const totals = budgets.reduce(
    (acc, item) => {
      acc.limit += item.limit;
      acc.spent += item.spent;
      acc.remaining += item.remaining;
      if (item.status === 'exceeded') acc.exceededCount += 1;
      if (item.status === 'warning') acc.warningCount += 1;
      return acc;
    },
    {
      limit: 0,
      spent: 0,
      remaining: 0,
      budgetCount: budgets.length,
      exceededCount: 0,
      warningCount: 0,
    },
  );
  totals.percent =
    totals.limit > 0 ? Number(((totals.spent / totals.limit) * 100).toFixed(1)) : 0;

  return {
    month,
    label: monthLabel(month),
    budgets,
    totals,
  };
}

export async function setBudget({ month, category, limit }) {
  const doc = await Budget.findOneAndUpdate(
    { month, category },
    { $set: { limit } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  return doc.toJSON();
}

export async function deleteBudget(id) {
  return Budget.findByIdAndDelete(id);
}
