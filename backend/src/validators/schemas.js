const { z } = require('zod');
const { ROLES } = require('../config/constants');

const uuidSchema = z.string().uuid('Invalid identifier format.');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(255).toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(255).toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
});

const createTenantSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters.').max(120),
  description: z.string().trim().max(500).optional().default(''),
  department: z.string().trim().min(2).max(120).optional().default('ABES Engineering College'),
});

const updateTenantSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  department: z.string().trim().min(2).max(120).optional(),
});

const joinTenantSchema = z.object({
  code: z.string().trim().min(4, 'Invitation code is required.').max(32),
});

const createInviteSchema = z.object({
  maxUses: z.number().int().min(1).max(500).nullable().optional().default(null),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional().default(30),
});

const updateRoleSchema = z.object({
  role: z.enum([ROLES.OWNER, ROLES.MEMBER]),
});

module.exports = {
  uuidSchema,
  registerSchema,
  loginSchema,
  updateProfileSchema,
  createTenantSchema,
  updateTenantSchema,
  joinTenantSchema,
  createInviteSchema,
  updateRoleSchema,
};
