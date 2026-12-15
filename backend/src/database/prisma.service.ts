import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { contractFromJson } from '@prisma/orm-postgres/static';
import postgres from '@prisma/orm-postgres/runtime';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Contract } from '../../../src/prisma/contract.d.js';

type PrismaPostgresClient = ReturnType<typeof postgres<Contract>>;

@Injectable()
export class PrismaService implements OnModuleDestroy {
  private readonly client: PrismaPostgresClient;

  constructor(config: ConfigService) {
    const contractPath = resolve(
      process.cwd(),
      '../src/prisma/contract.json',
    );
    const contractJson = JSON.parse(readFileSync(contractPath, 'utf8'));
    const contract = contractFromJson<Contract>(contractJson);

    this.client = postgres({
      contract,
      url: config.getOrThrow<string>('DATABASE_URL'),
    });
  }

  get orm(): PrismaPostgresClient['orm'] {
    return this.client.orm;
  }

  async onModuleDestroy() {
    await this.client.close();
  }
}
