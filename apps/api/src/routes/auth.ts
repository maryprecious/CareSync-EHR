import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { LoginSchema, type AuthUser, type DemoAccountSummary, type UserRole } from '@caresync/shared';
import { prisma } from '../db/client.js';
import { DEMO_PASSWORD } from '../db/seedData.js';
import { requireAuth, signAuthToken, type AuthenticatedRequest } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { recordAuditLog } from '../services/audit.js';

export const authRouter = Router();

authRouter.get('/demo-accounts', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      include: { facility: true },
      orderBy: { email: 'asc' },
    });
    const accounts: DemoAccountSummary[] = users.map((u) => ({
      email: u.email,
      fullName: u.fullName,
      title: u.title,
      role: u.role as UserRole,
      facilityName: u.facility.name,
      demoPassword: DEMO_PASSWORD,
    }));
    res.json({ accounts });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email and password.' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      include: { facility: true },
    });

    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      title: user.title,
      role: user.role as UserRole,
      facilityId: user.facilityId,
      facilityName: user.facility.name,
    };

    const token = signAuthToken(authUser);

    await recordAuditLog({
      actor: authUser,
      action: 'SESSION_LOGIN',
      entityType: 'USER',
      entityId: authUser.id,
      summary: `${authUser.fullName} signed in (${authUser.role}).`,
    });

    res.json({ token, user: authUser });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

