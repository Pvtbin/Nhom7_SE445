import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { Budget } from './models/Budget.js';
import { Transaction } from './models/Transaction.js';
import { currentMonthVN, previousMonth, todayVN } from './utils/dates.js';

const force = process.argv.includes('--force');

function mulberry32(seed) {
  return function random() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(20261117);

function randInt(min, max, step = 1000) {
  const value = min + random() * (max - min);
  return Math.max(step, Math.round(value / step) * step);
}

function pick(items) {
  return items[Math.floor(random() * items.length)];
}

function makeDate(month, day) {
  const dd = String(day).padStart(2, '0');
  return new Date(`${month}-${dd}T12:00:00+07:00`);
}

const monthlyExpensePlan = [
  { category: 'Nhà ở', day: 3, amount: [4_000_000, 4_000_000], notes: ['Tiền thuê nhà'] },
  { category: 'Hóa đơn', day: 8, amount: [800_000, 1_200_000], notes: ['Tiền điện', 'Tiền nước'] },
  { category: 'Hóa đơn', day: 10, amount: [220_000, 220_000], notes: ['Internet'] },
  { category: 'Giáo dục', day: 12, amount: [300_000, 500_000], notes: ['Sách', 'Khóa học online'] },
  { category: 'Sức khỏe', day: 16, amount: [150_000, 600_000], notes: ['Thuốc', 'Gym'] },
  { category: 'Mua sắm', day: 19, amount: [200_000, 900_000], notes: ['Quần áo', 'Đồ gia dụng'] },
  { category: 'Mua sắm', day: 21, amount: [500_000, 1_500_000], notes: ['Mỹ phẩm'] },
  { category: 'Giải trí', day: 23, amount: [100_000, 500_000], notes: ['Xem phim', 'Spotify', 'Du lịch cuối tuần'] },
];

const foodNotes = ['Cơm trưa', 'Cà phê', 'Đi chợ', 'Ăn tối', 'Trà sữa', 'Bún bò', 'Mua rau củ'];
const transportNotes = ['Xăng xe', 'Grab đi làm', 'Gửi xe', 'Vé xe buýt'];

// Hạn mức cố ý tạo đủ 3 trạng thái demo: vượt, sắp vượt và trong mức an toàn.
const budgetPlan = [
  { category: 'Nhà ở', limit: 4_500_000 },
  { category: 'Hóa đơn', limit: 1_500_000 },
  { category: 'Ăn uống', limit: 1_400_000 },
  { category: 'Đi lại', limit: 450_000 },
  { category: 'Mua sắm', limit: 800_000 },
  { category: 'Giải trí', limit: 500_000 },
  { category: 'Sức khỏe', limit: 500_000 },
  { category: 'Giáo dục', limit: 500_000 },
];

function buildMonth(monthKey, maxDay) {
  const items = [];

  items.push({
    type: 'income',
    amount: 15_000_000,
    category: 'Lương',
    note: `Lương tháng ${monthKey.slice(5)}`,
    date: makeDate(monthKey, Math.min(5, maxDay)),
  });

  if (random() > 0.35) {
    items.push({
      type: 'income',
      amount: randInt(2_000_000, 4_500_000, 100_000),
      category: 'Freelance',
      note: 'Dự án thiết kế website',
      date: makeDate(monthKey, Math.min(20, maxDay)),
    });
  }

  for (const plan of monthlyExpensePlan) {
    if (plan.day > maxDay) continue;
    items.push({
      type: 'expense',
      amount: randInt(plan.amount[0], plan.amount[1]),
      category: plan.category,
      note: pick(plan.notes),
      date: makeDate(monthKey, plan.day),
    });
  }

  for (let i = 0; i < 16; i += 1) {
    const day = 1 + Math.floor(random() * maxDay);
    items.push({
      type: 'expense',
      amount: randInt(30_000, 150_000),
      category: 'Ăn uống',
      note: pick(foodNotes),
      date: makeDate(monthKey, day),
    });
  }

  for (let i = 0; i < 7; i += 1) {
    const day = 1 + Math.floor(random() * maxDay);
    items.push({
      type: 'expense',
      amount: randInt(20_000, 80_000),
      category: 'Đi lại',
      note: pick(transportNotes),
      date: makeDate(monthKey, day),
    });
  }

  return items;
}

async function seedBudgets(months) {
  const operations = [];
  for (const month of months) {
    for (const plan of budgetPlan) {
      operations.push({
        updateOne: {
          filter: { month, category: plan.category },
          update: { $setOnInsert: { limit: plan.limit } },
          upsert: true,
        },
      });
    }
  }
  const result = await Budget.bulkWrite(operations);
  console.log(
    `[seed] Đã tạo ${result.upsertedCount} ngân sách mẫu ` +
      `(${budgetPlan.length} danh mục × ${months.length} tháng).`,
  );
}

async function main() {
  await connectDB(env.mongoUri);

  const existing = await Transaction.countDocuments();
  if (existing > 0 && !force) {
    console.log(`[seed] Đã có ${existing} giao dịch. Bỏ qua để không ghi đè dữ liệu.`);
    console.log('[seed] Nếu muốn xoá và tạo lại: npm run seed -- --force');
    await disconnectDB();
    return;
  }
  if (existing > 0 && force) {
    await Transaction.deleteMany({});
    await Budget.deleteMany({});
    console.log(`[seed] Đã xoá ${existing} giao dịch và toàn bộ ngân sách cũ.`);
  }

  const current = currentMonthVN();
  const previous = previousMonth(current);
  const beforePrevious = previousMonth(previous);
  const today = Number(todayVN().slice(8, 10));

  const rows = [
    ...buildMonth(beforePrevious, 28),
    ...buildMonth(previous, 30),
    ...buildMonth(current, today),
  ];

  // Một khoản chi lớn để SynBot có dữ liệu minh hoạ "khoản chi lớn nhất".
  rows.push({
    type: 'expense',
    amount: 2_000_000,
    category: 'Mua sắm',
    note: 'Mua điện thoại',
    date: makeDate(current, Math.min(10, today)),
  });

  await Transaction.insertMany(rows);
  await seedBudgets([beforePrevious, previous, current]);

  const counts = await Transaction.aggregate([
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$date', timezone: '+07:00' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  console.log(`[seed] Đã thêm ${rows.length} giao dịch mẫu:`);
  for (const row of counts) {
    console.log(`  - ${row._id}: ${row.count} giao dịch`);
  }

  await disconnectDB();
}

main().catch(async (error) => {
  console.error('[seed] Lỗi:', error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
