import { Module } from '@nestjs/common';
import { RbacService } from './rbac.service';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { RedisModule } from '../../common/redis/redis.module';
import { RbacController } from './rbac.controller';

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [RbacController],
  providers: [RbacService],
  exports: [RbacService],
})
export class RbacModule {}
