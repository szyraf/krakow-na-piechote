import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller';
import { ProposeChangesHandler } from './handlers/propose-changes.handler';

@Module({
  controllers: [AssistantController],
  providers: [ProposeChangesHandler],
})
export class AssistantModule {}
