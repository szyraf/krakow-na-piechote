import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/guards';
import { Mediator } from '../mediator/mediator';
import { ResetDataCommand } from './handlers/reset-data.handler';

// Admin endpoints for a single module's data live in that module (e.g. attractions-admin.controller.ts).
// What is left here spans the whole application.
@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly mediator: Mediator) {}

  @Post('reset')
  @HttpCode(204)
  reset() {
    this.mediator.send(new ResetDataCommand());
  }
}
