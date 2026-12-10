import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { hashPassword } from '../auth/password';
import { AccountStatus, User } from './user.entity';

export type NewAccount = Pick<User, 'name' | 'email' | 'role'> &
  Partial<Pick<User, 'phone' | 'status' | 'createdBy'>> & { password: string };

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  // The single way to create an account, for registration and staff provisioning alike.
  async create({ password, ...account }: NewAccount, audit?: (user: User, manager: EntityManager) => Promise<void>): Promise<User> {
    if (await this.users.existsBy({ email: account.email })) throw new ConflictException('Email already registered');
    if (account.phone && (await this.users.existsBy({ phone: account.phone }))) {
      throw new ConflictException('Phone number already registered');
    }
    const draft = this.users.create({ status: AccountStatus.Active, ...account, passwordHash: await hashPassword(password) });
    return this.users.manager.transaction(async (manager) => {
      const user = await manager.save(draft);
      await audit?.(user, manager);
      return user;
    });
  }

  findForLogin(identifier: string): Promise<User | null> {
    const column = identifier.includes('@') ? 'user.email' : 'user.phone';
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where(`${column} = :identifier`, { identifier })
      .getOne();
  }

  // Callers are responsible for ending the account's sessions.
  async setPassword(id: number, password: string) {
    await this.users.update({ id }, { passwordHash: await hashPassword(password) });
  }

  findById(id: number) {
    return this.users.findOneBy({ id });
  }
}
