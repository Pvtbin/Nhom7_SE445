import { Transaction } from '../models/Transaction.js';
import { getMonthSummary, getMonthlyTrend } from './analytics.js';
import { getBudgetOverview } from './budgets.js';
import {
  formatDateShortVN,
  formatDateVN,
  previousMonth,
} from '../utils/dates.js';

const VN_OFFSET = '+07:00';

function vnToday() {
  return formatDateVN(new Date());
}

function addDaysISO(isoDate, delta) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function monthMeta(month) {
  const [year, m] = month.split('-').map(Number);
  return {
    daysInMonth: new Date(Date.UTC(year, m, 0)).getUTCDate(),
  };
}

function pctChange(current, previous) {
  if (!previous) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

function groupBuckets(rows) {
  const result = {
    todayExpense: 0,
    todayIncome: 0,
    weekExpense: 0,
    prevWeekExpense: 0,
    weekIncome: 0,
    categories: new Map(),
  };

  for (const row of rows) {
    const { bucket, type, category } = row._id;
    const isToday = bucket === 'today';
    const isCurrent = isToday || bucket === 'currentWeek';
    const isPrevious = bucket === 'previousWeek';

    if (isToday) {
      if (type === 'expense') result.todayExpense += row.total;
      else result.todayIncome += row.total;
    }
    if (isCurrent) {
      if (type === 'expense') result.weekExpense += row.total;
      else result.weekIncome += row.total;
    }
    if (isPrevious && type === 'expense') {
      result.prevWeekExpense += row.total;
    }
    if (type === 'expense' && (isCurrent || isPrevious)) {
      if (!result.categories.has(category)) {
        result.categories.set(category, { current: 0, previous: 0 });
      }
      const entry = result.categories.get(category);
      entry[isCurrent ? 'current' : 'previous'] += row.total;
    }
  }

  result.todayExpense = Math.round(result.todayExpense);
  result.todayIncome = Math.round(result.todayIncome);
  result.weekExpense = Math.round(result.weekExpense);
  result.prevWeekExpense = Math.round(result.prevWeekExpense);
  result.weekIncome = Math.round(result.weekIncome);
  return result;
}

function buildInsights({
  current,
  previousSummary,
  budgets,
  isCurrentMonth,
  daysLeft,
  safeToSpend,
  forecast,
  anomalies,
  week,
}) {
  const insights = [];
  const totals = current.totals;
  const budgetTotals = budgets?.totals;

  if (isCurrentMonth && budgetTotals) {
    const exceeded = budgets.budgets
      .filter((item) => item.status === 'exceeded')
      .sort((a, b) => b.percent - a.percent);
    const warning = budgets.budgets
      .filter((item) => item.status === 'warning')
      .sort((a, b) => b.percent - a.percent);

    if (exceeded.length > 0) {
      const names = exceeded
        .slice(0, 2)
        .map((item) => `${item.category} (${item.percent}%)`)
        .join(', ');
      insights.push({
        kind: 'danger',
        title: 'Đã vượt ngân sách',
        body: `${names}${exceeded.length > 2 ? ` và ${exceeded.length - 2} danh mục khác` : ''}. Ưu tiên cắt chi ở các danh mục này trong ${daysLeft} ngày còn lại.`,
      });
    } else if (warning.length > 0) {
      const names = warning
        .slice(0, 2)
        .map((item) => `${item.category} (${item.percent}%)`)
        .join(', ');
      insights.push({
        kind: 'warning',
        title: 'Sắp chạm hạn mức',
        body: `${names} đã dùng từ 80% ngân sách. Giảm nhịp chi hoặc điều chỉnh hạn mức cho ${daysLeft} ngày còn lại.`,
      });
    }
  }

  if (anomalies.length > 0) {
    const top = anomalies[0];
    const change = top.changePercent === null
      ? `từ ${Math.round(top.previous).toLocaleString('vi-VN')}đ lên ${Math.round(top.current).toLocaleString('vi-VN')}đ`
      : `tăng ${top.changePercent}% trong 7 ngày`;
    insights.push({
      kind: 'info',
      title: `${top.category} đang tăng`,
      body: `Chi cho ${top.category} ${change}. Kiểm tra lại các khoản phát sinh để tránh lặp lại.`,
    });
  }

  if (isCurrentMonth && forecast.expense > 0) {
    if (totals.income > 0 && forecast.expense > totals.income) {
      insights.push({
        kind: 'danger',
        title: 'Dự báo chi vượt thu',
        body: `Với nhịp chi hiện tại, cuối tháng bạn có thể chi ${Math.round(forecast.expense).toLocaleString('vi-VN')}đ, cao hơn thu nhập ${Math.round(totals.income).toLocaleString('vi-VN')}đ.`,
      });
    } else if (safeToSpend.perDay > 0 && week.weekExpense / 7 > safeToSpend.perDay * 1.2) {
      insights.push({
        kind: 'warning',
        title: 'Nhịp chi đang nhanh hơn mức an toàn',
        body: `7 ngày qua chi trung bình ${Math.round(week.weekExpense / 7).toLocaleString('vi-VN')}đ/ngày, trong khi mức an toàn còn ${safeToSpend.perDay.toLocaleString('vi-VN')}đ/ngày.`,
      });
    }
  }

  if (isCurrentMonth && totals.income > 0) {
    if (totals.savingsRate !== null && totals.savingsRate < 20) {
      insights.push({
        kind: totals.savingsRate < 0 ? 'danger' : 'warning',
        title: totals.savingsRate < 0 ? 'Đang chi vượt thu' : 'Tỷ lệ tiết kiệm còn thấp',
        body:
          totals.savingsRate < 0
            ? `Tháng này bạn chi nhiều hơn thu ${Math.round(Math.abs(totals.balance)).toLocaleString('vi-VN')}đ.`
            : `Bạn đang giữ lại ${totals.savingsRate}% thu nhập. Mục tiêu hợp lý là từ 20%.`,
      });
    }
  }

  if (!isCurrentMonth && previousSummary) {
    const prevExpense = previousSummary.totals.expense;
    const change = pctChange(totals.expense, prevExpense);
    if (change !== null) {
      insights.push({
        kind: change > 10 ? 'warning' : 'info',
        title: change > 0 ? 'Chi tiêu tăng so với tháng trước' : 'Chi tiêu giảm so với tháng trước',
        body: `Tổng chi ${change > 0 ? 'tăng' : 'giảm'} ${Math.abs(change)}% so với tháng trước (${Math.round(prevExpense).toLocaleString('vi-VN')}đ).`,
      });
    }
  }

  const topExpense = current.byCategory.find((row) => row.type === 'expense');
  if (topExpense && insights.length < 4) {
    insights.push({
      kind: 'info',
      title: `Danh mục chi lớn nhất: ${topExpense.category}`,
      body: `${Math.round(topExpense.total).toLocaleString('vi-VN')}đ, chiếm ${topExpense.share}% tổng chi tháng này.`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      kind: 'success',
      title: 'Mọi thứ đang trong tầm kiểm soát',
      body:
        isCurrentMonth && Number.isFinite(safeToSpend.perDay)
          ? `Bạn còn khoảng ${safeToSpend.perDay.toLocaleString('vi-VN')}đ/ngày cho ${daysLeft} ngày còn lại.`
          : 'Không có bất thường lớn trong tháng này.',
    });
  }

  return insights.slice(0, 4);
}

export async function getInsights(month) {
  const today = vnToday();
  const { daysInMonth } = monthMeta(month);
  const isCurrentMonth = month === today.slice(0, 7);
  const dayOfMonth = isCurrentMonth ? Number(today.slice(8, 10)) : daysInMonth;
  const daysLeft = isCurrentMonth ? daysInMonth - dayOfMonth + 1 : 0;

  const weekStart = addDaysISO(today, -6);
  const prevWeekStart = addDaysISO(today, -13);
  const tomorrow = addDaysISO(today, 1);
  const prevMonth = previousMonth(month);

  const [current, previousSummary, budgets, trend, bucketRows] = await Promise.all([
    getMonthSummary(month),
    getMonthSummary(prevMonth),
    getBudgetOverview(month),
    getMonthlyTrend(month, 6),
    Transaction.aggregate([
      {
        $match: {
          date: {
            $gte: new Date(`${prevWeekStart}T00:00:00${VN_OFFSET}`),
            $lt: new Date(`${tomorrow}T00:00:00${VN_OFFSET}`),
          },
        },
      },
      {
        $group: {
          _id: {
            bucket: {
              $switch: {
                branches: [
                  {
                    case: {
                      $gte: [
                        '$date',
                        new Date(`${today}T00:00:00${VN_OFFSET}`),
                      ],
                    },
                    then: 'today',
                  },
                  {
                    case: {
                      $gte: [
                        '$date',
                        new Date(`${weekStart}T00:00:00${VN_OFFSET}`),
                      ],
                    },
                    then: 'currentWeek',
                  },
                  {
                    case: {
                      $gte: [
                        '$date',
                        new Date(`${prevWeekStart}T00:00:00${VN_OFFSET}`),
                      ],
                    },
                    then: 'previousWeek',
                  },
                ],
                default: 'older',
              },
            },
            type: '$type',
            category: '$category',
          },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const week = groupBuckets(bucketRows);
  week.changePercent = pctChange(week.weekExpense, week.prevWeekExpense);

  const budgetRemaining = budgets.budgets.reduce(
    (sum, item) => sum + Math.max(item.limit - item.spent, 0),
    0,
  );
  const incomeRemaining = Math.max(current.totals.income - current.totals.expense, 0);
  const usesBudget = budgets.budgets.length > 0;
  const pool = Math.round(usesBudget ? budgetRemaining : incomeRemaining);
  const perDay = isCurrentMonth && daysLeft > 0 ? Math.round(pool / daysLeft) : null;

  const dailyAverage = isCurrentMonth
    ? Math.round(current.totals.expense / Math.max(dayOfMonth, 1))
    : Math.round(current.totals.expense / daysInMonth);

  const forecastExpense = isCurrentMonth
    ? Math.round(dailyAverage * daysInMonth)
    : current.totals.expense;
  const forecast = {
    expense: forecastExpense,
    balance: Math.round(current.totals.income - forecastExpense),
    dailyAverage,
  };

  const safeToSpend = {
    basis: usesBudget ? 'budget' : 'income',
    pool,
    perDay,
    daysLeft,
    spentToday: week.todayExpense,
  };

  const anomalies = [...week.categories.entries()]
    .map(([category, value]) => ({
      category,
      current: Math.round(value.current),
      previous: Math.round(value.previous),
      changePercent:
        value.previous > 0
          ? Number((((value.current - value.previous) / value.previous) * 100).toFixed(1))
          : null,
      delta: Math.round(value.current - value.previous),
    }))
    .filter(
      (item) =>
        item.current >= 80_000 &&
        item.delta >= 50_000 &&
        (item.previous === 0 || item.current >= item.previous * 1.35),
    )
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 3);

  const insights = buildInsights({
    current,
    previousSummary,
    budgets,
    isCurrentMonth,
    daysLeft,
    safeToSpend,
    forecast,
    anomalies,
    week,
  });

  const topDay = [...current.daily]
    .filter((row) => row.expense > 0)
    .sort((a, b) => b.expense - a.expense)[0];

  return {
    month,
    label: current.label,
    isCurrentMonth,
    daysInMonth,
    dayOfMonth,
    daysLeft,
    today: {
      date: today,
      label: formatDateShortVN(new Date(`${today}T12:00:00${VN_OFFSET}`)),
      expense: week.todayExpense,
      income: week.todayIncome,
    },
    safeToSpend,
    forecast,
    week: {
      label: `${formatDateShortVN(new Date(`${weekStart}T12:00:00${VN_OFFSET}`))} – ${formatDateShortVN(new Date(`${today}T12:00:00${VN_OFFSET}`))}`,
      expense: week.weekExpense,
      previousExpense: week.prevWeekExpense,
      changePercent: week.changePercent,
      income: week.weekIncome,
    },
    monthOverMonth: {
      previousExpense: previousSummary.totals.expense,
      changePercent: pctChange(current.totals.expense, previousSummary.totals.expense),
    },
    anomalies,
    insights,
    budget: {
      count: budgets.totals.budgetCount,
      exceeded: budgets.totals.exceededCount,
      warning: budgets.totals.warningCount,
      spent: budgets.totals.spent,
      limit: budgets.totals.limit,
      percent: budgets.totals.percent,
    },
    topDay: topDay
      ? {
          date: topDay.date,
          label: formatDateShortVN(new Date(`${topDay.date}T12:00:00${VN_OFFSET}`)),
          expense: topDay.expense,
        }
      : null,
    trend,
  };
}
