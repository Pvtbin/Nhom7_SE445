import { formatDateVN } from '../utils/dates.js';

const VN_OFFSET = '+07:00';

const EXPENSE_KEYWORDS = [
  {
    category: 'Ăn uống',
    words: [
      'an uong', 'an sang', 'an trua', 'an toi', 'an', 'com', 'pho', 'bun', 'mi',
      'banh', 'che', 'cafe', 'ca phe', 'tra sua', 'nuoc', 'nha hang', 'quan an',
      'do an', 'ship do an', 'grab food', 'shopeefood', 'baemin', 'bua an',
    ],
  },
  {
    category: 'Đi lại',
    words: [
      'di lai', 'grab', 'be', 'taxi', 'xe om', 'xang', 'dau', 've', 've xe',
      'xe bus', 'bus', 'tau', 'may bay', 'gui xe', 'cao toc', 'uber',
    ],
  },
  {
    category: 'Nhà ở',
    words: ['nha o', 'tien nha', 'tien tro', 'thue nha', 'thue tro', 'chung cu'],
  },
  {
    category: 'Hóa đơn',
    words: [
      'hoa don', 'tien dien', 'tien nuoc', 'internet', 'wifi', 'dien thoai',
      'cuoc', 'phi dich vu', 'truyen hinh', 'cap quang', 'dien', 'nuoc',
    ],
  },
  {
    category: 'Mua sắm',
    words: [
      'mua sam', 'shopee', 'lazada', 'tiki', 'tiktok shop', 'quan ao', 'ao',
      'quan', 'giay', 'dep', 'my pham', 'do dung', 'sieu thi', 'bach hoa',
      'dien may', 'do gia dung', 'mua dien thoai',
    ],
  },
  {
    category: 'Giải trí',
    words: [
      'giai tri', 'phim', 'cinema', 'cgv', 'game', 'netflix', 'spotify',
      'youtube', 'du lich', 'karaoke', 'bar', 'pub', 'ca nhac', 'xem phim',
    ],
  },
  {
    category: 'Sức khỏe',
    words: [
      'suc khoe', 'thuoc', 'kham', 'benh', 'benh vien', 'phong kham',
      'nha thuoc', 'vien phi', 'bao hiem y te', 'gym', 'yoga',
    ],
  },
  {
    category: 'Giáo dục',
    words: [
      'giao duc', 'hoc phi', 'hoc', 'sach', 'vo', 'khoa hoc', 'lop hoc',
      'truong', 'hoc them', 'chung chi', 'ielts', 'tieng anh',
    ],
  },
  {
    category: 'Khác',
    words: ['khac', 'tang', 'qua', 'tu thien', 'phi phat', 'dat coc'],
  },
];

const INCOME_KEYWORDS = [
  {
    category: 'Lương',
    words: ['luong', 'salary', 'tra luong', 'tien luong'],
  },
  {
    category: 'Freelance',
    words: ['freelance', 'du an', 'nhan viec', 'lam them', 'outsource'],
  },
  {
    category: 'Thưởng',
    words: ['thuong', 'bonus', 'hoa hong', 'commission'],
  },
  {
    category: 'Lãi tiết kiệm',
    words: ['lai', 'lai suat', 'co tuc', 'tiet kiem', 'dau tu'],
  },
  {
    category: 'Thu nhập khác',
    words: [
      'thu nhap', 'nhan tien', 'duoc tra', 'ban hang', 'ban do',
      'tien hoan', 'hoan tien', 'me cho', 'bo cho', 'qua tang',
    ],
  },
];

const INCOME_WORDS = [
  'luong', 'thuong', 'freelance', 'nhan tien', 'duoc tra', 'ban hang',
  'tien hoan', 'hoan tien', 'lai suat', 'co tuc', 'thu nhap', 'me cho', 'bo cho',
];

const DATE_WORDS =
  /\b(?:hôm nay|hom nay|hôm qua|hom qua|hôm kia|hom kia|sáng nay|sang nay|sáng qua|sang qua|trưa nay|trua nay|trưa qua|trua qua|chiều nay|chieu nay|chiều qua|chieu qua|tối nay|toi nay|tối qua|toi qua|tuần trước|tuan truoc|thứ\s*[2-7]|thu\s*[2-7]|thứ\s*hai|thu\s*hai|thứ\s*ba|thu\s*ba|thứ\s*tư|thu\s*tu|thứ\s*năm|thu\s*nam|thứ\s*sáu|thu\s*sau|thứ\s*bảy|thu\s*bay|chủ nhật|chu nhat)\b/giu;

const EXPLICIT_DATE =
  /\b(?:(?:ngày|ngay)\s*)?(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{4}))?\b/iu;

const AMOUNT_PATTERNS = [
  {
    re: /(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|củ|cu)\s*(\d{1,2})\b/iu,
    kind: 'compound',
  },
  {
    re: /(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngàn|nghin|ngan)\s*(?:rưỡi|ruoi)\b/iu,
    kind: 'half',
    mult: 1_000,
  },
  {
    re: /(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|củ|cu)\s*(?:rưỡi|ruoi)\b/iu,
    kind: 'half',
    mult: 1_000_000,
  },
  {
    re: /(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|củ|cu)\b/iu,
    kind: 'unit',
    mult: 1_000_000,
  },
  {
    re: /(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngàn|nghin|ngan)\b/iu,
    kind: 'unit',
    mult: 1_000,
  },
  {
    re: /(\d+(?:[.,]\d+)?)\s*(?:xị|xi)\b/iu,
    kind: 'unit',
    mult: 100_000,
  },
  {
    re: /(\d+(?:[.,]\d+)?)\s*m\b/iu,
    kind: 'unit',
    mult: 1_000_000,
  },
];

const AMOUNT_STRIP_PATTERNS = [
  /\d+(?:[.,]\d+)?\s*(?:tr|triệu|trieu|củ|cu)\s*\d{1,2}\b/giu,
  /\d+(?:[.,]\d+)?\s*(?:k|nghìn|ngàn|nghin|ngan|tr|triệu|trieu|củ|cu)\s*(?:rưỡi|ruoi)\b/giu,
  /\d+(?:[.,]\d+)?\s*(?:k|nghìn|ngàn|nghin|ngan|tr|triệu|trieu|củ|cu|xị|xi|m)\b/giu,
  /\d{1,3}(?:[.,\s]\d{3})+\b/gu,
];

function normalize(text) {
  return text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasPhrase(norm, phrase) {
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(phrase)}(?:$|[^a-z0-9])`, 'i').test(norm);
}

function addDaysISO(isoDate, delta) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function parseNumber(raw) {
  let value = raw.trim();
  const hasComma = value.includes(',');
  const hasDot = value.includes('.');
  if (hasComma && hasDot) {
    value = value.replace(/\./g, '').replace(',', '.');
  } else if (hasComma || hasDot) {
    const separator = hasComma ? ',' : '.';
    const parts = value.split(separator);
    if (parts.length > 2) {
      value = parts.join('');
    } else if (parts[1].length === 3) {
      value = parts.join('');
    } else {
      value = `${parts[0]}.${parts[1]}`;
    }
  }
  return Number(value);
}

function extractAmount(norm) {
  for (const pattern of AMOUNT_PATTERNS) {
    const match = norm.match(pattern.re);
    if (!match) continue;

    if (pattern.kind === 'compound') {
      const base = parseNumber(match[1]);
      const fraction = Number(`0.${match[2]}`);
      return {
        amount: Math.round((base + fraction) * 1_000_000),
        raw: match[0],
        assumedUnit: false,
      };
    }

    if (pattern.kind === 'half') {
      return {
        amount: Math.round(parseNumber(match[1]) * pattern.mult + pattern.mult / 2),
        raw: match[0],
        assumedUnit: false,
      };
    }

    return {
      amount: Math.round(parseNumber(match[1]) * pattern.mult),
      raw: match[0],
      assumedUnit: false,
    };
  }

  const grouped = norm.match(/\b(\d{1,3}(?:[.,\s]\d{3})+)\b/);
  if (grouped) {
    return {
      amount: Math.round(parseNumber(grouped[1])),
      raw: grouped[0],
      assumedUnit: false,
    };
  }

  const plain = norm.match(/\b(\d+)\b/);
  if (plain) {
    const value = Number(plain[1]);
    const assumedUnit = value < 1_000;
    return {
      amount: Math.round(assumedUnit ? value * 1_000 : value),
      raw: plain[0],
      assumedUnit,
    };
  }

  return { amount: null, raw: '', assumedUnit: false };
}

function parseDateParts(norm, todayISO) {
  if (/\bhom kia\b/.test(norm)) {
    return { date: addDaysISO(todayISO, -2), matched: 'hôm kia' };
  }
  if (/\bhom qua\b/.test(norm) || /\b(sang|trua|chieu|toi) qua\b/.test(norm)) {
    return { date: addDaysISO(todayISO, -1), matched: 'hôm qua' };
  }
  if (
    /\bhom nay\b/.test(norm) ||
    /\b(sang|trua|chieu|toi) nay\b/.test(norm)
  ) {
    return { date: todayISO, matched: 'hôm nay' };
  }

  const explicit = norm.match(EXPLICIT_DATE);
  if (explicit) {
    const day = Number(explicit[1]);
    const month = Number(explicit[2]);
    const year = explicit[3] ? Number(explicit[3]) : Number(todayISO.slice(0, 4));
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    ) {
      return {
        date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        matched: explicit[0],
      };
    }
  }

  const weekday = norm.match(
    /\bthu\s*(?:([2-7])|(hai|ba|tu|nam|sau|bay))\b|\bchu nhat\b/,
  );
  if (weekday) {
    const wordToNumber = { hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6 };
    const target = weekday[0].includes('chu nhat')
      ? 0
      : Number(weekday[1] ? Number(weekday[1]) - 1 : wordToNumber[weekday[2]]);
    const todayDow = new Date(`${todayISO}T00:00:00Z`).getUTCDay();
    let delta = (todayDow - target + 7) % 7;
    if (/\btuan truoc\b/.test(norm)) delta += 7;
    return {
      date: addDaysISO(todayISO, -delta),
      matched: weekday[0].trim(),
    };
  }

  return { date: todayISO, matched: null };
}

function detectType(norm) {
  const word = INCOME_WORDS.find((item) => hasPhrase(norm, item));
  return word ? { type: 'income', matched: word } : { type: 'expense', matched: null };
}

function detectCategory(norm, type) {
  const groups = type === 'income' ? INCOME_KEYWORDS : EXPENSE_KEYWORDS;
  let best = { category: type === 'income' ? 'Thu nhập khác' : 'Khác', score: 0, matched: null };

  for (const group of groups) {
    let score = 0;
    let matched = null;
    for (const word of group.words) {
      if (hasPhrase(norm, word)) {
        score += word.split(' ').length;
        if (!matched || word.length > matched.length) matched = word;
      }
    }
    if (
      score > best.score ||
      (score > 0 &&
        score === best.score &&
        (matched?.length ?? 0) > (best.matched?.length ?? 0))
    ) {
      best = { category: group.category, score, matched };
    }
  }

  return best;
}

function cleanNote(text, matchedAmountRaw) {
  let note = text;
  note = note.replace(DATE_WORDS, ' ');
  note = note.replace(EXPLICIT_DATE, ' ');
  note = note.replace(/\btháng\s*\d{1,2}\b/giu, ' ');
  note = note.replace(/\bthang\s*\d{1,2}\b/giu, ' ');
  for (const pattern of AMOUNT_STRIP_PATTERNS) {
    note = note.replace(pattern, ' ');
  }
  if (matchedAmountRaw) {
    note = note.replace(new RegExp(escapeRegex(matchedAmountRaw), 'giu'), ' ');
  }

  note = note.replace(
    /^\s*(?:mình|tôi|em|anh|chị|vừa|đã|ghi|thêm|nhập|cho tôi|giúp tôi)\s+/iu,
    '',
  );
  note = note.replace(/\s+/g, ' ').trim();
  note = note.replace(/^[\s,.;:+\-–—]+|[\s,.;:+\-–—]+$/g, '');
  if (note.length > 200) note = note.slice(0, 200).trim();
  if (note) note = note.charAt(0).toUpperCase() + note.slice(1);
  return note;
}

function formatDateLabel(isoDate) {
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function parseQuickText(text) {  const cleaned = text.trim();
  const norm = normalize(cleaned);
  const todayISO = formatDateVN(new Date());

  const withoutDates = norm
    .replace(DATE_WORDS, ' ')
    .replace(EXPLICIT_DATE, ' ')
    .replace(/\bthang\s*\d{1,2}\b/g, ' ');

  const amountInfo = extractAmount(withoutDates);
  const dateInfo = parseDateParts(norm, todayISO);
  const typeInfo = detectType(norm);
  const categoryInfo = detectCategory(norm, typeInfo.type);
  const note = cleanNote(cleaned, amountInfo.raw);
  const warnings = [];

  if (amountInfo.amount === null) {
    warnings.push('Chưa nhận ra số tiền. Bạn nhập lại số tiền giúp mình.');
  } else if (amountInfo.amount <= 0 || amountInfo.amount > 1_000_000_000_000) {
    warnings.push('Số tiền không hợp lệ, bạn kiểm tra lại giúp mình.');
  }
  if (amountInfo.assumedUnit) {
    warnings.push('Không thấy đơn vị tiền, mình tạm hiểu là nghìn đồng.');
  }
  if (!categoryInfo.matched) {
    warnings.push(
      typeInfo.type === 'income'
        ? 'Chưa rõ nguồn thu, mình tạm chọn Thu nhập khác.'
        : 'Chưa rõ danh mục, mình tạm chọn Khác.',
    );
  }

  let confidence = 0.35;
  if (amountInfo.amount !== null) confidence += 0.3;
  if (categoryInfo.matched) confidence += 0.2;
  if (dateInfo.matched) confidence += 0.1;
  if (typeInfo.matched) confidence += 0.05;

  return {
    text: cleaned,
    type: typeInfo.type,
    amount: amountInfo.amount,
    category: categoryInfo.category,
    note: note || categoryInfo.category,
    date: dateInfo.date,
    dateLabel: formatDateLabel(dateInfo.date),
    confidence: Math.min(0.98, Number(confidence.toFixed(2))),
    warnings,
    matched: {
      amount: amountInfo.raw,
      category: categoryInfo.matched,
      date: dateInfo.matched,
      type: typeInfo.matched,
    },
  };
}
