import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import { User } from '../models/user.model.js';
import { Employee } from '../models/employee.model.js';
import { Role, DEFAULT_ROLES } from '../models/role.model.js';
import { Department } from '../models/department.model.js';
import { Designation } from '../models/designation.model.js';

async function setupInitialData(): Promise<void> {
  await connectDatabase();

  logger.info('Seeding roles...');
  for (const r of DEFAULT_ROLES) {
    const existing = await Role.findOne({ slug: r.slug }).exec();
    if (!existing) {
      await Role.create(r);
    } else if (r.isSystem) {
      existing.name = r.name;
      existing.description = r.description;
      existing.permissions = r.permissions;
      await existing.save();
    }
  }

  const adminRole = await Role.findOne({ slug: 'admin' });
  const employeeRole = await Role.findOne({ slug: 'employee' });

  if (!adminRole || !employeeRole) {
    throw new Error('Roles not found');
  }

  // 1. Create Super Admin
  const adminEmail = 'admin@example.com';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await User.create({
      email: adminEmail,
      password: 'AdminPassword123!',
      firstName: 'Super',
      lastName: 'Admin',
      role: adminRole._id,
      status: 'active',
      emailVerified: true,
      loginMethod: 'email',
    });
    logger.info(`Super Admin created: ${adminEmail} / AdminPassword123!`);
  } else {
    logger.info('Super Admin already exists');
  }

  // 2. Create Dept and Designation
  let dept = await Department.findOne({ code: 'IT' });
  if (!dept) {
    dept = await Department.create({
      name: 'Information Technology',
      code: 'IT',
      status: 'active',
    });
  }

  let desig = await Designation.findOne({ name: 'Software Engineer' });
  if (!desig) {
    desig = await Designation.create({
      name: 'Software Engineer',
      department: dept._id,
    });
  }

  // 3. Create 10 Fake Employees
  logger.info('Creating 10 fake employees...');
  const firstNames = ['John', 'Jane', 'Robert', 'Mary', 'Michael', 'Linda', 'William', 'Elizabeth', 'David', 'Barbara'];
  const lastNames = ['Smith', 'Doe', 'Johnson', 'Brown', 'Williams', 'Jones', 'Miller', 'Davis', 'Garcia', 'Rodriguez'];

  for (let i = 0; i < 10; i++) {
    const email = `employee${i + 1}@example.com`;
    const existingUser = await User.findOne({ email });

    if (!existingUser) {
      const user = await User.create({
        email,
        password: 'Password123!',
        firstName: firstNames[i],
        lastName: lastNames[i],
        role: employeeRole._id,
        status: 'active',
        emailVerified: true,
        loginMethod: 'email',
      });

      await Employee.create({
        userId: user._id,
        firstName: firstNames[i],
        lastName: lastNames[i],
        email: email,
        phone: `987654321${i}`,
        department: dept._id,
        designation: desig._id,
        joiningDate: new Date(),
        employmentType: 'full-time',
        status: 'active',
        salary: {
          basic: 30000 + (i * 1000),
          hra: 5000,
          da: 2000,
          specialAllowance: 1000,
        }
      });
      logger.info(`Employee created: ${email}`);
    }
  }

  logger.info('Initial data setup complete');
  await disconnectDatabase();
}

setupInitialData().catch((err) => {
  logger.error({ err }, 'Setup failed');
  process.exit(1);
});
