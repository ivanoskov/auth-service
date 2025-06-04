import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email } });
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async create(user: Pick<User, 'email' | 'passwordHash' | 'firstName' | 'lastName' | 'role'>): Promise<User> {
    const entity = this.usersRepository.create(user);
    return this.usersRepository.save(entity);
  }

  async updateProfile(
    id: string,
    profile: Partial<Pick<User, 'firstName' | 'lastName'>>
  ): Promise<User | null> {
    await this.usersRepository.update({ id }, profile);
    return this.findById(id);
  }
}
