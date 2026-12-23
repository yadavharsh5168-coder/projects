const bcrypt = require('bcryptjs');
const { AppError } = require('../utils/errors');
const { signToken } = require('../middleware/auth');
const { AVATAR_COLORS } = require('../config/constants');
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
} = require('../validators/schemas');

function formatUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarColor: row.avatar_color,
    createdAt: row.created_at,
  };
}

function createAuthController({ db }) {
  return {
    async register(req, res) {
      const data = registerSchema.parse(req.body);

      const existing = await db.query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
        [data.email]
      );
      if (existing.rows.length > 0) {
        throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
      }

      const passwordHash = await bcrypt.hash(data.password, 12);
      const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

      const { rows } = await db.query(
        `INSERT INTO users (name, email, password_hash, avatar_color)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, avatar_color, created_at`,
        [data.name, data.email, passwordHash, avatarColor]
      );

      const user = formatUser(rows[0]);
      const token = signToken(user);

      res.status(201).json({ token, user });
    },

    async login(req, res) {
      const data = loginSchema.parse(req.body);

      const { rows } = await db.query(
        `SELECT id, name, email, password_hash, avatar_color, created_at
         FROM users WHERE LOWER(email) = LOWER($1)`,
        [data.email]
      );

      if (rows.length === 0) {
        throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
      }

      const userRow = rows[0];
      const matches = await bcrypt.compare(data.password, userRow.password_hash);
      if (!matches) {
        throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
      }

      const user = formatUser(userRow);
      const token = signToken(user);

      res.json({ token, user });
    },

    async me(req, res) {
      const { rows } = await db.query(
        `SELECT id, name, email, avatar_color, created_at
         FROM users WHERE id = $1`,
        [req.user.id]
      );
      if (rows.length === 0) {
        throw new AppError('Account not found.', 404, 'USER_NOT_FOUND');
      }
      res.json({
        user: {
          ...formatUser(rows[0]),
          isDemo: Boolean(req.isDemo),
        },
      });
    },

    async updateMe(req, res) {
      const data = updateProfileSchema.parse(req.body);
      const { rows } = await db.query(
        `UPDATE users SET name = $2 WHERE id = $1
         RETURNING id, name, email, avatar_color, created_at`,
        [req.user.id, data.name]
      );
      if (rows.length === 0) {
        throw new AppError('Account not found.', 404, 'USER_NOT_FOUND');
      }
      res.json({
        user: {
          ...formatUser(rows[0]),
          isDemo: Boolean(req.isDemo),
        },
      });
    },
  };
}

module.exports = { createAuthController };
