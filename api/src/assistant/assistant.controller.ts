import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { daysSchema, planRequestSchema } from '../planner/planner.schemas';
import { ProposeChangesHandler } from './handlers/propose-changes.handler';

const proposeSchema = z.object({
  request: planRequestSchema,
  days: daysSchema,
  message: z.string().trim().min(1, 'Napisz, co zmienić w planie.').max(300, 'Polecenie może mieć najwyżej 300 znaków.'),
});

@Controller('assistant')
export class AssistantController {
  constructor(private readonly proposeChanges: ProposeChangesHandler) {}

  @Post('propose')
  @HttpCode(200)
  propose(@Body() body: unknown) {
    const { request, days, message } = parse(proposeSchema, body);
    return this.proposeChanges.execute(request, days, message);
  }
}
