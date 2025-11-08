import express from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult } from 'express-validator';
import { getPrisma } from '../utils/db.js';
import crypto from 'crypto';
import { signAccessToken, signRefreshToken, setAuthCookies, clearAuthCookies, verifyRefreshToken } from '../utils/jwt.js';
import { getGitHubUser } from '../utils/github.js';

const router = express.Router();

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
}

router.post(
  '/signup',
  [
    body('email').isEmail(),
    body('password').isLength({ min: 8 }),
    body('name').notEmpty(),
    body('role').optional().isIn(['ADMIN', 'MANAGER', 'MEMBER', 'SALES']),
  ],
  async (req, res) => {
    const validationErrors = validationResult(req);
    if (!validationErrors.isEmpty()) {
      return res.status(400).json({ errors: validationErrors.array() });
    }

    const { email, password, name, role, githubUsername } = req.body;
    
    // Normalize githubUsername: treat empty string, null, undefined as null
    const normalizedGitHubUsername = githubUsername && typeof githubUsername === 'string' 
      ? githubUsername.trim() || null 
      : null;
    const prisma = await getPrisma();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    // Validate GitHub username if provided
    let validatedGitHubUsername = null;
    if (normalizedGitHubUsername) {
      try {
        const githubUserResult = await getGitHubUser(normalizedGitHubUsername);
        if (!githubUserResult.success) {
          // If GitHub is not configured, allow signup without validation
          if (githubUserResult.error && githubUserResult.error.includes('GitHub integration not configured')) {
            console.warn('GitHub validation skipped: GitHub token not configured. Username will be saved without validation.');
            validatedGitHubUsername = normalizedGitHubUsername;
          } else {
            // GitHub is configured but username is invalid
            return res.status(400).json({
              error: `Invalid GitHub username: ${githubUserResult.error}. Please check your GitHub username and try again.`,
            });
          }
        } else {
          // GitHub is configured and username is valid
          validatedGitHubUsername = githubUserResult.user.login;
        }
      } catch (error) {
        // Unexpected error - log it but allow signup to proceed
        console.error('Unexpected error during GitHub validation:', error);
        validatedGitHubUsername = normalizedGitHubUsername;
      }
    }

    const hash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        email,
        password: hash,
        name,
        role,
        githubUsername: validatedGitHubUsername,
      },
    });
    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const refreshToken = signRefreshToken({ sub: user.id, role: user.role });
    await prisma.refreshToken.create({
      data: {
        tokenHash: crypto.createHash('sha256').update(refreshToken).digest('hex'),
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
    setAuthCookies(res, accessToken, refreshToken);
    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        githubUsername: user.githubUsername,
      },
    });
  }
);

router.post('/login', [body('email').isEmail(), body('password').notEmpty()], async (req, res) => {
  if (handleValidation(req, res)) return;
  const { email, password } = req.body;

  const prisma = await getPrisma();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(401).json({ error: 'Invalid credentials' });
  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = signRefreshToken({ sub: user.id, role: user.role });
  await prisma.refreshToken.create({ data: { tokenHash: crypto.createHash('sha256').update(refreshToken).digest('hex'), userId: user.id, expiresAt: new Date(Date.now() + 7 * 86400000) } });
  setAuthCookies(res, accessToken, refreshToken);
  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      githubUsername: user.githubUsername,
    },
  });
});

router.post('/logout', async (req, res) => {
  clearAuthCookies(res);
  res.json({ success: true });
});

router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.oneflow_refresh;
    if (!token) return res.status(401).json({ error: 'No refresh token' });
  const prisma = await getPrisma();
  const decoded = verifyRefreshToken(token);
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revoked || stored.expiresAt < new Date()) return res.status(401).json({ error: 'Invalid refresh token' });
    const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user) return res.status(401).json({ error: 'Invalid user' });
    const newAccess = signAccessToken({ sub: user.id, role: user.role });
    const newRefresh = signRefreshToken({ sub: user.id, role: user.role });
    await prisma.refreshToken.create({
      data: {
        tokenHash: crypto.createHash('sha256').update(newRefresh).digest('hex'),
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
    setAuthCookies(res, newAccess, newRefresh);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        githubUsername: user.githubUsername,
      },
    });
  } catch (e) {
    return res.status(401).json({ error: 'Refresh failed' });
  }
});

router.post('/forgot-password', [body('email').isEmail()], async (req, res) => {
  if (handleValidation(req, res)) return;
  const { email } = req.body;
  const prisma = await getPrisma();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.json({ success: true });
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  await prisma.passwordResetToken.create({ data: { tokenHash, userId: user.id, expiresAt: new Date(Date.now() + 3600 * 1000) } });
  // In real implementation send email. For now return token for manual usage.
  res.json({ resetToken: rawToken });
});

router.post('/reset-password', [body('token').notEmpty(), body('password').isLength({ min: 8 })], async (req, res) => {
  if (handleValidation(req, res)) return;
  const { token, password } = req.body;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const prisma = await getPrisma();
  const stored = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!stored || stored.consumed || stored.expiresAt < new Date()) return res.status(400).json({ error: 'Invalid token' });
  const hash = await bcrypt.hash(password, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: stored.userId }, data: { password: hash } }),
    prisma.passwordResetToken.update({ where: { tokenHash }, data: { consumed: true } }),
  ]);
  res.json({ success: true });
});

export default router;
