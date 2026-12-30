import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { LoginSchema, RegisterSchema, type AuthUser, type DemoAccountSummary, type UserRole } from '@caresync/shared';
import { prisma } from '../db/client.js';
import { DEMO_PASSWORD } from '../db/seedData.js';
import { requireAuth, signAuthToken, type AuthenticatedRequest } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { recordAuditLog } from '../services/audit.js';

export const authRouter = Router();

function defaultTitleForRole(role: UserRole): string {
  switch (role) {
    case 'PHYSICIAN':
      return 'Attending Physician';
    case 'PHARMACIST':
      return 'Clinical Pharmacist';
    case 'NURSE':
      return 'Registered Nurse, RN';
    case 'MEDICAL_VA':
      return 'Medical Virtual Assistant';
    case 'ADMIN':
      return 'Operations Administrator';
  }
}

authRouter.get('/demo-accounts', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { email: { endsWith: '@caresync.demo' } },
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

authRouter.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide your name, a valid email, and a password of at least 6 characters.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const facility =
      (parsed.data.facilityId
        ? await prisma.facility.findUnique({ where: { id: parsed.data.facilityId } })
        : null) ??
      (await prisma.facility.findUnique({ where: { id: 'fac-central' } })) ??
      (await prisma.facility.findFirst());

    if (!facility) {
      res.status(500).json({ error: 'No clinical facility is configured.' });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const title = parsed.data.title?.trim() || defaultTitleForRole(parsed.data.role);

    const created = await prisma.user.create({
      data: {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        email,
        passwordHash,
        fullName: parsed.data.fullName.trim(),
        title,
        role: parsed.data.role,
        facilityId: facility.id,
      },
      include: { facility: true },
    });

    const authUser: AuthUser = {
      id: created.id,
      email: created.email,
      fullName: created.fullName,
      title: created.title,
      role: created.role as UserRole,
      facilityId: created.facilityId,
      facilityName: created.facility.name,
    };

    const token = signAuthToken(authUser);

    await recordAuditLog({
      actor: authUser,
      action: 'SESSION_REGISTER',
      entityType: 'USER',
      entityId: authUser.id,
      summary: `${authUser.fullName} registered an account (${authUser.role}).`,
    });

    res.status(201).json({ token, user: authUser });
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

