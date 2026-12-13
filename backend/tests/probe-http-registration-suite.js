// clothmart/backend/tests/probe-http-registration-suite.js
import http from 'http';

function post(url, data, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const body = JSON.stringify(data);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...headers,
        },
      },
      (res) => {
        let resBody = '';
        res.on('data', (chunk) => (resBody += chunk));
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(resBody);
          } catch {
            parsed = resBody;
          }
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: parsed,
          });
        });
      }
    );

    req.on('error', (err) => reject(err));
    req.write(body);
    req.end();
  });
}

async function run() {
  const email = `http_customer_${Date.now()}@test.com`;
  const password = 'Password123';

  console.log('====================================================');
  console.log('   HTTP REGISTRATION & AUTHENTICATION ENDPOINT TESTS');
  console.log('====================================================\n');

  // 1. Direct registration on port 5000
  console.log('1. Testing POST http://localhost:5000/api/auth/register');
  const res1 = await post('http://localhost:5000/api/auth/register', {
    name: 'HTTP Customer',
    email,
    password,
    phone: '01712345678',
  }, { Origin: 'http://localhost:5173' });
  console.log('   Status Code:', res1.statusCode);
  console.log('   Success:', res1.body.success);
  console.log('   User ID:', res1.body.data?.user?.id);
  console.log('   User Role:', res1.body.data?.user?.role);
  if (res1.statusCode !== 201) throw new Error('Expected 201');

  // 2. Proxied registration through Vite on port 5173
  const proxiedEmail = `proxy_customer_${Date.now()}@test.com`;
  console.log('\n2. Testing POST http://localhost:5173/api/auth/register (Vite Proxy)');
  const res2 = await post('http://localhost:5173/api/auth/register', {
    name: 'Proxy Customer',
    email: proxiedEmail,
    password,
    phone: '01812345678',
  });
  console.log('   Status Code:', res2.statusCode);
  console.log('   Success:', res2.body.success);
  console.log('   User ID:', res2.body.data?.user?.id);
  console.log('   User Role:', res2.body.data?.user?.role);
  if (res2.statusCode !== 201) throw new Error('Expected 201');

  // 3. Duplicate email rejection
  console.log('\n3. Testing Duplicate Email on http://localhost:5000/api/auth/register');
  const res3 = await post('http://localhost:5000/api/auth/register', {
    name: 'Duplicate',
    email,
    password,
  });
  console.log('   Status Code:', res3.statusCode);
  console.log('   Response Message:', res3.body.message);
  if (res3.statusCode !== 409) throw new Error('Expected 409');

  // 4. Invalid input rejection (Weak password)
  console.log('\n4. Testing Weak Password on http://localhost:5000/api/auth/register');
  const res4 = await post('http://localhost:5000/api/auth/register', {
    name: 'Weak Pass',
    email: `weak_${Date.now()}@test.com`,
    password: 'weak',
  });
  console.log('   Status Code:', res4.statusCode);
  console.log('   Validation Errors:', res4.body.errors?.map(e => e.msg));
  if (res4.statusCode !== 422) throw new Error('Expected 422');

  // 5. Customer Login with registered credentials
  console.log('\n5. Testing Customer Login on http://localhost:5000/api/auth/login');
  const res5 = await post('http://localhost:5000/api/auth/login', {
    email,
    password,
  });
  console.log('   Status Code:', res5.statusCode);
  console.log('   Login User:', res5.body.data?.user?.email);
  console.log('   Login Role:', res5.body.data?.user?.role);
  if (res5.statusCode !== 200) throw new Error('Expected 200');

  // 6. Admin Login
  console.log('\n6. Testing Admin Login on http://localhost:5000/api/auth/login');
  const res6 = await post('http://localhost:5000/api/auth/login', {
    email: 'admin@gmail.com',
    password: 'Admin123',
  });
  console.log('   Status Code:', res6.statusCode);
  console.log('   Admin Email:', res6.body.data?.user?.email);
  console.log('   Admin Role:', res6.body.data?.user?.role);
  if (res6.statusCode !== 200) throw new Error('Expected 200');

  console.log('\n====================================================');
  console.log('   ALL HTTP REGISTRATION & AUTH PROBES PASSED!');
  console.log('====================================================\n');
}

run().catch((e) => {
  console.error('Probe failed:', e);
  process.exit(1);
});
