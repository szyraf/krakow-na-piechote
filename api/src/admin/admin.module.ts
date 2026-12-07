import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminController } from './admin.controller';
import { ResetDataHandler } from './handlers/reset-data.handler';

@Module({
  imports: [AuthModule],
  controllers: [AdminController],
  providers: [ResetDataHandler],
})
export class AdminModule {}
