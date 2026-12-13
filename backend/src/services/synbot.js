import { CohereClientV2 } from 'cohere-ai';
import { formatMoney } from './aiContext.js';

const SYSTEM_PROMPT = `Bạn là SynBot — trợ lý tài chính cá nhân của ứng dụng "AI-Powered Personal Finance Management System".

Nhiệm vụ: trả lời câu hỏi về chi tiêu, thu nhập, tiết kiệm và ngân sách của người dùng dựa DUY NHẤT vào phần DỮ LIỆU được hệ thống cung cấp bên dưới.

Quy tắc bắt buộc:
1. Luôn trả lời bằng tiếng Việt, thân thiện, xưng "mình" và gọi người dùng là "bạn".
2. Ngắn gọn: tối đa 6 câu hoặc 5 gạch đầu dòng. Đi thẳng vào câu hỏi.
3. Mọi con số phải lấy chính xác từ DỮ LIỆU. Tuyệt đối không bịa giao dịch, không tự cộng trừ ra số mới. Nếu dữ liệu không có, nói rõ "hiện chưa có dữ liệu".
4. Khi so sánh, nêu cả chênh lệch tuyệt đối và phần trăm.
5. Đưa 1-2 gợi ý thực tế, ngắn gọn (ví dụ: đặt hạn mức cho danh mục chi lớn nhất).
6. Không hứa hẹn lợi nhuận, không tư vấn đầu tư chuyên nghiệp. Nếu câu hỏi vượt phạm vi, nhắc người dùng tham khảo chuyên gia.
7. Định dạng tiền theo VNĐ, ví dụ 1.250.000đ.
8. Nếu DỮ LIỆU có mục NGÂN SÁCH, ưu tiên nêu danh mục vượt hoặc sắp vượt, số tiền còn lại và gợi ý điều chỉnh theo hạn mức. Không tự tính lại các con số.`;

let cachedClient = null;
let cachedKey = null;

function getClient(apiKey) {
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new CohereClientV2({ token: apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function normalize(text) {
  return text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function percentChange(currentValue, previousValue) {
  if (!previousValue) return null;
  return Math.round(((currentValue - previousValue) / previousValue) * 100);
}

function describeChange(currentValue, previousValue, label) {
  const change = percentChange(currentValue, previousValue);
  if (change === null) return '';
  if (change === 0) return `${label} không đổi so với tháng trước.`;
  const word = change > 0 ? 'tăng' : 'giảm';
  return `${label} ${word} ${Math.abs(change)}% so với tháng trước.`;
}

const FIXED_EXPENSE_CATEGORIES = new Set(['Nhà ở', 'Hóa đơn', 'Giáo dục', 'Sức khỏe']);

function topCategoryTip(summary) {
  const expenses = summary.byCategory.filter((row) => row.type === 'expense');
  if (expenses.length === 0) return null;
  const top = expenses.find((row) => !FIXED_EXPENSE_CATEGORIES.has(row.category)) ?? expenses[0];
  return (
    `Gợi ý: "${top.category}" chiếm ${top.share}% tổng chi (${formatMoney(top.total)}). ` +
    'Thử đặt hạn mức tháng sau thấp hơn 10–15% cho danh mục này.'
  );
}

function isBudgetQuestion(q) {
  return q.includes('ngan sach') || q.includes('han muc');
}

function budgetReply(budgets) {
  const items = budgets?.budgets ?? [];
  if (items.length === 0) {
    return (
      'Tháng này bạn chưa đặt ngân sách nào. Vào tab "Ngân sách" để đặt hạn mức cho các ' +
      'danh mục chi lớn, mình sẽ cảnh báo khi bạn dùng tới 80% và khi vượt hạn mức.'
    );
  }

  const exceeded = items
    .filter((item) => item.status === 'exceeded')
    .sort((a, b) => b.percent - a.percent);
  const warning = items
    .filter((item) => item.status === 'warning')
    .sort((a, b) => b.percent - a.percent);
  const okCount = items.length - exceeded.length - warning.length;
  const lines = [];

  if (exceeded.length > 0) {
    lines.push('**Danh mục vượt ngân sách:**');
    for (const item of exceeded.slice(0, 3)) {
      lines.push(
        `- ${item.category}: đã chi ${formatMoney(item.spent)} / ${formatMoney(item.limit)} ` +
          `(${item.percent}%), vượt ${formatMoney(item.spent - item.limit)}`,
      );
    }
    if (exceeded.length > 3) {
      lines.push(`- ... và ${exceeded.length - 3} danh mục khác`);
    }
  }
  if (warning.length > 0) {
    lines.push('**Danh mục sắp vượt (từ 80%):**');
    for (const item of warning.slice(0, 3)) {
      lines.push(
        `- ${item.category}: đã chi ${formatMoney(item.spent)} / ${formatMoney(item.limit)} ` +
          `(${item.percent}%), còn ${formatMoney(item.remaining)}`,
      );
    }
    if (warning.length > 3) {
      lines.push(`- ... và ${warning.length - 3} danh mục khác`);
    }
  }
  if (exceeded.length === 0 && warning.length === 0) {
    lines.push(`Tất cả ${items.length} danh mục đang trong mức an toàn.`);
  }

  lines.push(
    `Tổng đã chi trong ngân sách: ${formatMoney(budgets.totals.spent)} / ` +
      `${formatMoney(budgets.totals.limit)} (${budgets.totals.percent}%).`,
  );
  if (okCount > 0 && (exceeded.length > 0 || warning.length > 0)) {
    lines.push(`Còn ${okCount} danh mục trong mức an toàn.`);
  }

  const worst = exceeded[0] ?? warning[0];
  if (worst) {
    lines.push(
      `Gợi ý: ưu tiên rà soát "${worst.category}" — giảm chi hoặc điều chỉnh hạn mức ` +
        'một cách có kiểm soát.',
    );
  }
  return lines.join('\n');
}

export function buildLocalReply(question, { current, previous, recent = [], budgets }) {
  const t = current.totals;
  const prev = previous?.totals;
  const q = normalize(question);

  if (t.transactionCount === 0 && !isBudgetQuestion(q)) {
    return (
      `Tháng này bạn chưa có giao dịch nào. Hãy thêm thu nhập và chi tiêu ở tab "Giao dịch", ` +
      'sau đó mình sẽ phân tích chi tiêu, tỷ lệ tiết kiệm và gợi ý ngân sách cho bạn.'
    );
  }

  if (/\b(xin chao|chao|hello|hi)\b/.test(q) || q.length < 4) {
    return (
      `Chào bạn! Tháng này bạn đã thu ${formatMoney(t.income)}, chi ${formatMoney(t.expense)}, ` +
      `còn lại ${formatMoney(t.balance)}. ` +
      'Bạn muốn xem chi tiêu theo danh mục, khoản chi lớn nhất hay tỷ lệ tiết kiệm?'
    );
  }

  if (isBudgetQuestion(q)) {
    return budgetReply(budgets);
  }

  if (q.includes('thang truoc')) {
    if (!previous || prev.transactionCount === 0) {
      return 'Tháng trước chưa có dữ liệu giao dịch nên mình chưa so sánh được.';
    }
    return (
      `**${previous.label}** bạn thu ${formatMoney(prev.income)}, chi ${formatMoney(prev.expense)}, ` +
      `còn lại ${formatMoney(prev.balance)}. ` +
      describeChange(t.expense, prev.expense, 'Chi tiêu tháng này')
    );
  }

  if (q.includes('lon nhat') || q.includes('dat nhat') || q.includes('cao nhat')) {
    if (current.topExpenses.length === 0) return 'Tháng này chưa có khoản chi nào.';
    const rows = current.topExpenses
      .slice(0, 3)
      .map((tx) => `- ${tx.dateLabel}: ${tx.category} — ${formatMoney(tx.amount)}`);
    return `**Các khoản chi lớn nhất tháng này:**\n${rows.join('\n')}`;
  }

  if (q.includes('gan day') || q.includes('lich su') || q.includes('moi nhat')) {
    if (recent.length === 0) return 'Chưa có giao dịch nào.';
    const rows = recent.slice(0, 5).map((tx) => {
      const type = tx.type === 'income' ? 'Thu' : 'Chi';
      return `- ${tx.dateLabel} · ${type} · ${tx.category} · ${formatMoney(tx.amount)}`;
    });
    return `**5 giao dịch gần nhất:**\n${rows.join('\n')}`;
  }

  if (q.includes('tiet kiem') || q.includes('de danh')) {
    if (t.savingsRate === null) {
      return (
        `Tháng này bạn chưa ghi nhận thu nhập nên chưa tính được tỷ lệ tiết kiệm. ` +
        `Hiện tổng chi là ${formatMoney(t.expense)}.`
      );
    }
    const status =
      t.savingsRate >= 20
        ? 'Đây là mức tốt, hãy duy trì!'
        : t.savingsRate > 0
          ? 'Nên đặt mục tiêu tối thiểu 20% thu nhập.'
          : 'Bạn đang chi vượt thu, cần rà soát các danh mục lớn.';
    const tip = topCategoryTip(current);
    return (
      `Tỷ lệ tiết kiệm tháng này là **${t.savingsRate}%** ` +
      `(thu ${formatMoney(t.income)}, chi ${formatMoney(t.expense)}). ${status}` +
      (tip ? `\n${tip}` : '')
    );
  }

  if (q.includes('thu nhap') || q.includes('thu ') || q.includes('luong')) {
    const incomes = current.byCategory.filter((row) => row.type === 'income');
    if (incomes.length === 0) return 'Tháng này chưa ghi nhận khoản thu nhập nào.';
    const rows = incomes
      .slice(0, 5)
      .map((row) => `- ${row.category}: ${formatMoney(row.total)} (${row.share}%)`);
    return (
      `**Thu nhập tháng này:** ${formatMoney(t.income)}\n${rows.join('\n')}\n` +
      describeChange(t.income, prev?.income, 'Thu nhập tháng này')
    );
  }

  if (q.includes('chi') || q.includes('tieu') || q.includes('danh muc')) {
    const expenses = current.byCategory.filter((row) => row.type === 'expense');
    if (expenses.length === 0) return 'Tháng này chưa có khoản chi nào.';
    const rows = expenses
      .slice(0, 5)
      .map((row) => `- ${row.category}: ${formatMoney(row.total)} (${row.share}%)`);
    const tip = topCategoryTip(current);
    return (
      `**Chi tiêu tháng này:** ${formatMoney(t.expense)}\n${rows.join('\n')}\n` +
      describeChange(t.expense, prev?.expense, 'Chi tiêu tháng này') +
      (tip ? `\n${tip}` : '')
    );
  }

  const tip = topCategoryTip(current);
  return (
    `**Tổng quan ${current.label}:** thu ${formatMoney(t.income)}, chi ${formatMoney(t.expense)}, ` +
    `còn lại ${formatMoney(t.balance)}` +
    (t.savingsRate === null ? '' : `, tỷ lệ tiết kiệm ${t.savingsRate}%`) +
    '.\n' +
    describeChange(t.expense, prev?.expense, 'Chi tiêu') +
    (tip ? `\n${tip}` : '') +
    '\nBạn có thể hỏi: "chi tiêu theo danh mục", "khoản chi lớn nhất", "giao dịch gần đây".'
  );
}

function extractText(response) {
  const blocks = response?.message?.content ?? [];
  return blocks
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

export async function askSynBot({ apiKey, model, question, history, context, summaries }) {
  const client = getClient(apiKey);
  if (!client) {
    return {
      reply: buildLocalReply(question, summaries),
      mode: 'local',
      model: null,
      usage: null,
      notice: 'Chưa cấu hình COHERE_API_KEY — SynBot đang trả lời bằng phân tích nội bộ.',
    };
  }

  const messages = [
    { role: 'system', content: `${SYSTEM_PROMPT}\n\n---\n${context.text}` },
    ...history.slice(-10).map((item) => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      content: item.content,
    })),
    { role: 'user', content: question },
  ];

  try {
    const response = await client.chat({
      model,
      messages,
      temperature: 0.3,
      maxTokens: 700,
    });
    const reply = extractText(response);
    if (!reply) throw new Error('Cohere trả về nội dung rỗng');

    return {
      reply,
      mode: 'cohere',
      model,
      usage: {
        inputTokens: response.usage?.tokens?.inputTokens ?? null,
        outputTokens: response.usage?.tokens?.outputTokens ?? null,
        billedUnits: response.usage?.billedUnits ?? null,
      },
      notice: null,
    };
  } catch (error) {
    console.error('[synbot] Cohere error:', error.message);
    return {
      reply: buildLocalReply(question, summaries),
      mode: 'local-fallback',
      model,
      usage: null,
      notice: `Không gọi được Cohere (${error.statusCode ?? error.message}). SynBot tạm trả lời bằng phân tích nội bộ.`,
    };
  }
}
