import test from 'node:test';
import assert from 'node:assert/strict';
import { isEnvSuperAdmin, superAdminOnly } from '../src/middlewares/adminMiddleware.js';

const invokeMiddleware = (user) => {
  let nextCalled = false;
  let statusCode = 200;
  let payload = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      payload = body;
      return this;
    },
  };
  superAdminOnly({ user }, res, () => {
    nextCalled = true;
  });
  return { nextCalled, statusCode, payload };
};

const withEnv = (vars, fn) => {
  const backup = {
    SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL,
    SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  };
  try {
    delete process.env.SUPER_ADMIN_EMAIL;
    delete process.env.SUPER_ADMIN_PASSWORD;
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
    Object.entries(vars).forEach(([k, v]) => {
      if (v !== undefined) process.env[k] = v;
    });
    fn();
  } finally {
    Object.entries(backup).forEach(([k, v]) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    });
  }
};

test('allows only the configured SUPER_ADMIN_EMAIL administrator', () => {
  withEnv({ SUPER_ADMIN_EMAIL: 'owner@clothmart.test', SUPER_ADMIN_PASSWORD: 'secret-value' }, () => {
    const owner = invokeMiddleware({ role: 'ADMIN', email: 'OWNER@clothmart.test', isSuperAdmin: false });
    assert.equal(owner.nextCalled, true);
    assert.equal(owner.statusCode, 200);

    // Case: another Admin even with DB isSuperAdmin=true MUST be denied 403
    const spoofedAdmin = invokeMiddleware({ role: 'ADMIN', email: 'other@clothmart.test', isSuperAdmin: true });
    assert.equal(spoofedAdmin.nextCalled, false);
    assert.equal(spoofedAdmin.statusCode, 403);

    // Case: Customer & Wholesale MUST be denied 403
    const customer = invokeMiddleware({ role: 'CUSTOMER', email: 'owner@clothmart.test', isSuperAdmin: true });
    assert.equal(customer.statusCode, 403);
    const wholesale = invokeMiddleware({ role: 'WHOLESALE_CUSTOMER', email: 'owner@clothmart.test', isSuperAdmin: true });
    assert.equal(wholesale.statusCode, 403);
  });
});

test('falls back to existing ADMIN_EMAIL and ADMIN_PASSWORD when SUPER_ADMIN_* are unset', () => {
  withEnv({ ADMIN_EMAIL: 'root@clothmart.test', ADMIN_PASSWORD: 'configured-password' }, () => {
    assert.equal(isEnvSuperAdmin({ role: 'ADMIN', email: 'root@clothmart.test' }), true);
    assert.equal(isEnvSuperAdmin({ role: 'ADMIN', email: 'second-admin@clothmart.test', isSuperAdmin: true }), false);
  });
});

test('fails closed and denies everyone when env email or password is missing', () => {
  withEnv({}, () => {
    assert.equal(invokeMiddleware({ role: 'ADMIN', email: 'admin@gmail.com', isSuperAdmin: true }).statusCode, 403);
  });
  withEnv({ SUPER_ADMIN_EMAIL: 'owner@clothmart.test' }, () => {
    assert.equal(invokeMiddleware({ role: 'ADMIN', email: 'owner@clothmart.test', isSuperAdmin: true }).statusCode, 403);
  });
  withEnv({ SUPER_ADMIN_PASSWORD: 'password-only' }, () => {
    assert.equal(invokeMiddleware({ role: 'ADMIN', email: 'owner@clothmart.test', isSuperAdmin: true }).statusCode, 403);
  });
});
