import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../db';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-for-dev';

// Add user to Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        email: string;
        isSuperAdmin: boolean;
        permissions: string[];
      };
    }
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };

    // Load ALL Roles and Resolve ALL Permissions
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    let isSuperAdmin = false;
    const permissionsSet = new Set<string>();

    user.roles.forEach(userRole => {
      const role = userRole.role;
      if (role.name === 'SuperAdmin') {
        isSuperAdmin = true;
      }
      role.permissions.forEach(rp => {
        permissionsSet.add(rp.permission.name);
      });
    });

    req.user = {
      id: user.id,
      email: user.email,
      isSuperAdmin,
      permissions: Array.from(permissionsSet),
    };

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

export const hasPermission = (requiredPermission: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (req.user.isSuperAdmin) {
      return next(); // SuperAdmin bypass
    }

    if (req.user.permissions.includes(requiredPermission)) {
      return next(); // User has permission
    }

    return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
  };
};

export const generateToken = (userId: number) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '24h' });
};
