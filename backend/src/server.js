import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';

try {
  await connectDB(env.mongoUri);
} catch (error) {
  console.error(`[db] Không kết nối được MongoDB: ${error.message}`);
  console.error('[db] Kiểm tra MongoDB đang chạy và MONGODB_URI trong backend/.env');
  process.exit(1);
}

const app = createApp();
const server = app.listen(env.port, () => {
  console.log(`[api] SynBot Finance API: http://localhost:${env.port}/api/health`);
  console.log(
    `[ai] Chế độ: ${env.cohereApiKey ? `Cohere (${env.cohereModel})` : 'local (chưa có COHERE_API_KEY)'}`,
  );
});

async function shutdown(signal) {
  console.log(`\n[api] Nhận ${signal}, đang tắt...`);
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
