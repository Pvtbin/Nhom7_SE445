/**
 * Smart Transaction Formatting for AI Analysis
 *
 * Mục tiêu: biến dữ liệu thô (hàng trăm giao dịch) thành một khối ngữ cảnh
 * ngắn gọn, có cấu trúc, đã tính sẵn các con số tổng hợp. LLM chỉ cần diễn giải,
 * không phải tự cộng trừ — giảm sai số, giảm token, tăng tốc độ trả lời.
 */

const MAX_RECENT_TRANSACTIONS = 40;
const MAX_CATEGORIES_PER_TYPE = 8;
const MAX_TOP_EXPENSES = 5;
const MAX_NOTE_CHARS = 40;
const MAX_CATEGORY_CHARS = 40;

const vndFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

export function formatMoney(amount) {
  return `${vndFormatter.format(Math.round(amount))}đ`;
}

function formatPercent(value) {
  return value === null || value === undefined ? '—' : `${value}%`;
}

/** Ghi chú/danh mục do người dùng nhập có thể chứa ký tự phá vỡ định dạng dòng. */
function sanitizeText(value, maxChars = MAX_NOTE_CHARS) {
  return String(value ?? '')
    .replace(/[\r\n|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
}

function categoryLines(summary, type, title) {
  const rows = summary.byCategory
    .filter((row) => row.type === type)
    .slice(0, MAX_CATEGORIES_PER_TYPE)
    .map(
      (row) =>
        `- ${sanitizeText(row.category, MAX_CATEGORY_CHARS)}: ${formatMoney(row.total)} ` +
        `(${formatPercent(row.share)}, ${row.count} giao dịch)`,
    );
  if (rows.length === 0) return [];
  return [`## ${title}`, ...rows];
}

function monthBlock(summary, title) {
  const { totals } = summary;
  if (totals.transactionCount === 0) {
    return [`## ${title}`, 'Chưa có giao dịch.'];
  }
  return [
    `## ${title}`,
    `Thu nhập: ${formatMoney(totals.income)} (${totals.incomeCount} giao dịch) | ` +
      `Chi tiêu: ${formatMoney(totals.expense)} (${totals.expenseCount} giao dịch) | ` +
      `Số dư: ${formatMoney(totals.balance)} | ` +
      `Tỷ lệ tiết kiệm: ${formatPercent(totals.savingsRate)}`,
  ];
}

function budgetBlock(budgets) {
  if (!budgets || budgets.budgets.length === 0) return [];
  const statusLabel = { ok: 'ổn', warning: 'sắp vượt', exceeded: 'vượt' };
  const lines = [
    `## NGÂN SÁCH — ${budgets.label} ` +
      '(hạn mức | đã chi | còn lại | % đã dùng | trạng thái)',
  ];
  for (const item of budgets.budgets) {
    lines.push(
      `- ${sanitizeText(item.category, MAX_CATEGORY_CHARS)}: ` +
        `${formatMoney(item.limit)} | ${formatMoney(item.spent)} | ` +
        `${formatMoney(item.remaining)} | ${formatPercent(item.percent)} | ` +
        `${statusLabel[item.status] ?? item.status}`,
    );
  }
  lines.push(
    `Tổng: ${formatMoney(budgets.totals.spent)} / ${formatMoney(budgets.totals.limit)} ` +
      `(${formatPercent(budgets.totals.percent)}), ` +
      `${budgets.totals.exceededCount} danh mục vượt, ` +
      `${budgets.totals.warningCount} danh mục sắp vượt.`,
  );
  return lines;
}

export function buildFinanceContext({
  today,
  current,
  previous,
  trend = [],
  recent = [],
  budgets,
  allTime,
}) {
  const lines = [];

  lines.push(
    'DỮ LIỆU TÀI CHÍNH CÁ NHÂN (do hệ thống tính sẵn từ cơ sở dữ liệu).',
    `Hôm nay: ${today}. Đơn vị tiền tệ: VNĐ.`,
    '',
  );

  lines.push(...monthBlock(current, `THÁNG HIỆN TẠI — ${current.label}`), '');
  if (previous) {
    lines.push(...monthBlock(previous, `THÁNG TRƯỚC — ${previous.label}`), '');
  }

  if (trend.length > 0) {
    lines.push('## XU HƯỚNG CÁC THÁNG GẦN ĐÂY (thu / chi)');
    for (const m of trend.filter((item) => item.count > 0)) {
      lines.push(
        `- ${m.label}: ${formatMoney(m.income)} / ${formatMoney(m.expense)} ` +
          `(${m.count} giao dịch)`,
      );
    }
    lines.push('');
  }

  const expenseLines = categoryLines(current, 'expense', 'CHI TIÊU THEO DANH MỤC (tháng này)');
  const incomeLines = categoryLines(current, 'income', 'THU NHẬP THEO DANH MỤC (tháng này)');
  if (expenseLines.length > 0) lines.push(...expenseLines, '');
  if (incomeLines.length > 0) lines.push(...incomeLines, '');

  const budgetLines = budgetBlock(budgets);
  if (budgetLines.length > 0) lines.push(...budgetLines, '');

  if (current.topExpenses.length > 0) {
    lines.push(`## ${MAX_TOP_EXPENSES} KHOẢN CHI LỚN NHẤT (tháng này)`);
    for (const tx of current.topExpenses.slice(0, MAX_TOP_EXPENSES)) {
      const note = sanitizeText(tx.note);
      lines.push(
        `- ${tx.dateLabel}: ${tx.category} — ${formatMoney(tx.amount)}` +
          (note ? ` — ${note}` : ''),
      );
    }
    lines.push('');
  }

  lines.push(
    `## GIAO DỊCH GẦN NHẤT (${recent.length} giao dịch mới nhất; ` +
      'định dạng: ngày|loại|số tiền|danh mục|ghi chú)',
  );
  if (recent.length === 0) {
    lines.push('Chưa có giao dịch.');
  } else {
    for (const tx of recent.slice(0, MAX_RECENT_TRANSACTIONS)) {
      const type = tx.type === 'income' ? 'thu' : 'chi';
      lines.push(
        `${tx.dateLabel}|${type}|${Math.round(tx.amount)}|` +
        `${sanitizeText(tx.category, MAX_CATEGORY_CHARS)}|${sanitizeText(tx.note)}`,
      );
    }
  }
  lines.push('');

  if (allTime) {
    lines.push(
      '## LŨY KẾ TOÀN BỘ',
      `Tổng thu: ${formatMoney(allTime.income)} | Tổng chi: ${formatMoney(allTime.expense)} | ` +
        `Số dư: ${formatMoney(allTime.balance)} | ${allTime.transactionCount} giao dịch`,
    );
  }

  const text = lines.join('\n').trim();
  return {
    text,
    stats: {
      transactionCount: recent.length,
      lines: text.split('\n').length,
      chars: text.length,
      approxTokens: Math.ceil(text.length / 3),
    },
  };
}
