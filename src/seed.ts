import { prisma } from './db';
import bcrypt from 'bcrypt';

async function main() {
  const adminEmail = 'admin@example.com';
  let admin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!admin) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    admin = await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedPassword,
        name: 'System Admin'
      }
    });
    console.log('Created admin user: admin@example.com / admin123');
  }

  // Ensure SuperAdmin role exists
  let superAdminRole = await prisma.role.findUnique({ where: { name: 'SuperAdmin' } });
  if (!superAdminRole) {
    superAdminRole = await prisma.role.create({
      data: {
        name: 'SuperAdmin',
        description: 'Global Administrator'
      }
    });
  }

  // Assign SuperAdmin to admin
  const hasRole = await prisma.userRole.findUnique({
    where: { userId_roleId: { userId: admin.id, roleId: superAdminRole.id } }
  });

  if (!hasRole) {
    await prisma.userRole.create({
      data: {
        userId: admin.id,
        roleId: superAdminRole.id
      }
    });
    console.log('Assigned SuperAdmin role to admin user.');
  }
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
