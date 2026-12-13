import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(backendRoot, '.env'), quiet: true });

export const env = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/synbot_finance',
  cohereApiKey: (process.env.COHERE_API_KEY || '').trim(),
  cohereModel: (process.env.COHERE_MODEL || 'command-r-08-2024').trim(),
};
