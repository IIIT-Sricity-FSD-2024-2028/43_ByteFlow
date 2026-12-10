// Creates the first Super Admin. Credentials come from the operator, never from the code.
import 'reflect-metadata';
import 'dotenv/config';
import { createInterface } from 'readline';
import dataSource from '../database/data-source';
import { AuditLog } from '../audit/audit-log.entity';
import { AuditService } from '../audit/audit.service';
import { passwordProblem } from '../auth/password';
import { Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';

function ask(question: string, hidden = false): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    if (hidden) (rl as unknown as { _writeToOutput: () => void })._writeToOutput = () => {};
  });
}

async function main() {
  await dataSource.initialize();
  try {
    const repository = dataSource.getRepository(User);
    if (await repository.existsBy({ role: Role.SuperAdmin })) {
      throw new Error('A Super Admin already exists. Further staff are created by that account.');
    }
    const name = (process.env.SUPER_ADMIN_NAME || (await ask('Name: '))).trim();
    const email = (process.env.SUPER_ADMIN_EMAIL || (await ask('Email: '))).trim().toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD || (await ask('Password (hidden): ', true));
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('A name and a valid email are required.');
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    const audit = new AuditService(dataSource.getRepository(AuditLog));
    await new UsersService(repository).create({ name, email, password, role: Role.SuperAdmin }, (user, manager) =>
      audit.record({ action: 'staff.created', target: { type: 'user', id: user.id }, details: { role: user.role, via: 'cli' } }, manager),
    );
    console.log('Super Admin created.');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
