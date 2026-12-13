// clothmart/backend/tests/probe-registration.js
import http from 'http';

function postJson(url, data, headers = {}) {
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
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: resBody,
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
  console.log('--- Probe 1: Direct backend localhost:5000 with Origin: http://localhost:5173 ---');
  try {
    const res1 = await postJson(
      'http://localhost:5000/api/auth/register',
      {
        name: 'Probe One',
        email: `probe1_${Date.now()}@test.com`,
        password: 'Password123',
        phone: '01712345678',
      },
      { Origin: 'http://localhost:5173' }
    );
    console.log('Status:', res1.statusCode);
    console.log('Headers:', res1.headers);
    console.log('Body:', res1.body);
  } catch (err) {
    console.error('Probe 1 Error:', err.message);
  }

  console.log('\n--- Probe 2: Direct backend localhost:5000 with Origin: http://127.0.0.1:5173 ---');
  try {
    const res2 = await postJson(
      'http://localhost:5000/api/auth/register',
      {
        name: 'Probe Two',
        email: `probe2_${Date.now()}@test.com`,
        password: 'Password123',
        phone: '01712345678',
      },
      { Origin: 'http://127.0.0.1:5173' }
    );
    console.log('Status:', res2.statusCode);
    console.log('Headers:', res2.headers);
    console.log('Body:', res2.body);
  } catch (err) {
    console.error('Probe 2 Error:', err.message);
  }

  console.log('\n--- Probe 3: Through Vite proxy on http://localhost:5173/api/auth/register ---');
  try {
    const res3 = await postJson(
      'http://localhost:5173/api/auth/register',
      {
        name: 'Probe Three',
        email: `probe3_${Date.now()}@test.com`,
        password: 'Password123',
        phone: '01712345678',
      },
      { Origin: 'http://localhost:5173' }
    );
    console.log('Status:', res3.statusCode);
    console.log('Headers:', res3.headers);
    console.log('Body:', res3.body);
  } catch (err) {
    console.error('Probe 3 Error:', err.message);
  }
}

run();
