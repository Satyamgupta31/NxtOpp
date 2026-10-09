import path from 'path';

process.env.NODE_ENV = 'test';
const testDbPath = path.resolve(__dirname, '../prisma/test.db').replace(/\\/g, '/');
process.env.DATABASE_URL = `file:${testDbPath}`;

