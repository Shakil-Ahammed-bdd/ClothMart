// clothmart/backend/tests/run-all-tests.js
// Executes all ClothMart backend test suites sequentially against PostgreSQL.

import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const testFiles = [
  'verify-admin-account.js',
  'registration-fix.test.js',
  'step5-comprehensive-verification.js',
  'auth.test.js',
  'admin-init.test.js',
  'retail.test.js',
  'wholesale.test.js',
  'wholesale-approval.test.js',
  'admin-dashboard.test.js',
  'orders-inventory-analytics.test.js',
];

console.log('====================================================');
console.log('   CLOTHMART FULL SYSTEM & SECURITY TEST RUNNER     ');
console.log('   Target: PostgreSQL Database (clothmart_db)       ');
console.log('====================================================\n');

let passedCount = 0;
let failedCount = 0;

for (const testFile of testFiles) {
  const filePath = path.join(__dirname, testFile);
  console.log(`\n▶ [EXEC] Running: ${testFile}`);
  try {
    execSync(`node "${filePath}"`, {
      stdio: 'inherit',
      cwd: path.resolve(__dirname, '..'),
      env: process.env,
    });
    console.log(`✔ [PASS] ${testFile}`);
    passedCount++;
  } catch {
    console.error(`✖ [FAIL] ${testFile}`);
    failedCount++;
    process.exit(1);
  }
}

console.log('\n====================================================');
console.log(`   ALL ${passedCount}/${testFiles.length} TEST SUITES PASSED ON POSTGRESQL!`);
console.log('====================================================\n');
