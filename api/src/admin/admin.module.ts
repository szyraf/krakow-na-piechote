import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { ResetDataHandler } from './handlers/reset-data.handler';

@Module({
  controllers: [AdminController],
  providers: [ResetDataHandler],
})
export class AdminModule {}
