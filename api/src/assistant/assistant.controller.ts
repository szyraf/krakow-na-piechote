import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { Mediator } from '../mediator/mediator';
import { daysSchema, planRequestSchema } from '../planner/planner.schemas';
import { ProposeChangesQuery } from './handlers/propose-changes.handler';

const proposeSchema = z.object({
  request: planRequestSchema,
  days: daysSchema,
  message: z.string().trim().min(1, 'Napisz, co zmienić w planie.').max(300, 'Polecenie może mieć najwyżej 300 znaków.'),
});

@Controller('assistant')
export class AssistantController {
  constructor(private readonly mediator: Mediator) {}

  @Post('propose')
  @HttpCode(200)
  propose(@Body() body: unknown) {
    const { request, days, message } = parse(proposeSchema, body);
    return this.mediator.send(new ProposeChangesQuery(request, days, message));
  }
}
