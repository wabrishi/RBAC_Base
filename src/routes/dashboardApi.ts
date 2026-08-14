import { Router } from 'express';
import { prisma } from '../db';
import { authenticate, hasPermission, generateToken } from '../core/auth';
import bcrypt from 'bcrypt';

const router = Router();

// --- Auth Routes ---
router.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = generateToken(user.id);
  res.json({ token, user: { id: user.id, email: user.email } });
});

// --- Dashboard API Routes (Requires Auth) ---
router.use(authenticate);

router.get('/me', (req, res) => {
  res.json(req.user);
});

// Users
router.get('/users', async (req, res) => {
  if (!req.user?.isSuperAdmin) return res.status(403).json({ error: 'Forbidden' });
  const users = await prisma.user.findMany({
    select: { id: true, email: true, createdAt: true, roles: { include: { role: true } } }
  });
  res.json(users);
});

// Plugins (Requires SuperAdmin or specific permission if we added one, assuming SuperAdmin for now)
router.get('/plugins', async (req, res) => {
  if (!req.user?.isSuperAdmin) return res.status(403).json({ error: 'Forbidden' });
  const plugins = await prisma.plugin.findMany();
  res.json(plugins);
});

router.post('/plugins/:id/toggle', async (req, res) => {
  if (!req.user?.isSuperAdmin) return res.status(403).json({ error: 'Forbidden' });
  const pluginId = req.params.id;
  const { enabled } = req.body;

  try {
    const updated = await prisma.plugin.update({
      where: { id: pluginId },
      data: { enabled: Boolean(enabled) }
    });
    res.json(updated);
  } catch (error) {
    res.status(404).json({ error: 'Plugin not found' });
  }
});

// Roles & Permissions
router.get('/roles', async (req, res) => {
  if (!req.user?.isSuperAdmin) return res.status(403).json({ error: 'Forbidden' });
  const roles = await prisma.role.findMany({
    include: { permissions: { include: { permission: true } } }
  });
  res.json(roles);
});

export default router;
