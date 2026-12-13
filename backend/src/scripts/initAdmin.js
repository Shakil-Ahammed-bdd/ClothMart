// backend/src/scripts/initAdmin.js
// One-time idempotent script to initialize the primary administrator account.
//
// Security & Idempotency Rules:
// 1. Never stores passwords in plain text (bcrypt with 12 rounds).
// 2. If admin@gmail.com already exists with role ADMIN, leaves it untouched.
// 3. Does NOT overwrite an existing admin's password.
// 4. If admin@gmail.com exists with a non-ADMIN role, halts and reports conflict.
//
// Usage: node src/scripts/initAdmin.js

import 'dotenv/config';
import bcrypt from 'bcryptjs';
import prisma from '../config/prismaClient.js';

const ADMIN_NAME = 'Admin';
const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_PASSWORD = 'Admin123';
const SALT_ROUNDS = 12;

export async function initializeAdmin() {
  console.log('🔒 ClothMart Initial Admin Account Initialization\n');

  try {
    // 1. Check if an account with this email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: ADMIN_EMAIL },
    });

    if (existingUser) {
      // Rule: Check role conflict
      if (existingUser.role !== 'ADMIN') {
        const errorMsg = `[SECURITY CONFLICT] An account with email "${ADMIN_EMAIL}" already exists with role "${existingUser.role}". Cannot promote or overwrite account automatically.`;
        console.error(`❌ ${errorMsg}`);
        return {
          status: 'CONFLICT',
          message: errorMsg,
          user: {
            id: existingUser.id,
            email: existingUser.email,
            role: existingUser.role,
            isActive: existingUser.isActive,
          },
        };
      }

      // Rule: If already ADMIN, do not overwrite password or create duplicate
      console.log(`ℹ️ Admin account "${ADMIN_EMAIL}" already exists with role ADMIN.`);
      console.log('   Preserving existing account without modifying password.');
      return {
        status: 'ALREADY_EXISTS',
        message: 'Admin account already exists. Existing credentials preserved.',
        user: {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
          isActive: existingUser.isActive,
        },
      };
    }

    // 2. Hash password securely with bcrypt
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);

    // 3. Create the initial ADMIN account
    const newAdmin = await prisma.user.create({
      data: {
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        password: hashedPassword,
        role: 'ADMIN',
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    console.log('✅ Admin account created successfully:');
    console.log(`   ID       : ${newAdmin.id}`);
    console.log(`   Username : ${newAdmin.name}`);
    console.log(`   Email    : ${newAdmin.email}`);
    console.log(`   Role     : ${newAdmin.role}`);
    console.log(`   Status   : ${newAdmin.isActive ? 'ACTIVE' : 'INACTIVE'}`);
    console.log(`   Created  : ${newAdmin.createdAt.toISOString()}`);
    console.log('\n🔒 Password has been securely hashed with bcrypt.');

    return {
      status: 'CREATED',
      message: 'Admin account created successfully.',
      user: newAdmin,
    };
  } catch (error) {
    console.error('❌ Failed to initialize admin account in database:', error.message);
    return {
      status: 'DB_ERROR',
      message: error.message,
    };
  } finally {
    await prisma.$disconnect();
  }
}

// Run directly if invoked via CLI
if (process.argv[1]?.endsWith('initAdmin.js')) {
  initializeAdmin().then((res) => {
    if (res.status === 'CONFLICT' || res.status === 'DB_ERROR') {
      process.exit(1);
    }
    process.exit(0);
  });
}
