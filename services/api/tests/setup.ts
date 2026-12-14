import path from 'path';
import os from 'os';

process.env.NODE_ENV = 'test';
process.env.EMAIL_DELIVERY_ENABLED = 'false';
process.env.OTP_ENABLED = 'false';
const requestedTestUrl = process.env.NXTOPP_TEST_DATABASE_URL;
if (!requestedTestUrl || !requestedTestUrl.startsWith('file:')) {
  throw new Error('Set NXTOPP_TEST_DATABASE_URL to a disposable SQLite database in the OS temp directory before running API tests.');
}
const testDbPath = path.resolve(requestedTestUrl.slice('file:'.length));
const tempRoot = path.resolve(os.tmpdir());
const relativeToTemp = path.relative(tempRoot, testDbPath);
if (!path.basename(testDbPath).startsWith('nxtopp-phase2b5-') || relativeToTemp.startsWith('..') || path.isAbsolute(relativeToTemp)) {
  throw new Error('Refusing API tests: database must be named nxtopp-phase2b5-* and live under the OS temp directory.');
}
process.env.DATABASE_URL = `file:${testDbPath.replace(/\\/g, '/')}`;

