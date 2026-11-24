import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { daysSchema, planRequestSchema } from '../planner/planner.controller';
import { AssistantService } from './assistant.service';

const proposeSchema = z.object({
  request: planRequestSchema,
  days: daysSchema,
  message: z.string().trim().min(1, 'Napisz, co zmienić w planie.').max(300, 'Polecenie może mieć najwyżej 300 znaków.'),
});

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post('propose')
  @HttpCode(200)
  propose(@Body() body: unknown) {
    const { request, days, message } = parse(proposeSchema, body);
    return this.assistant.propose(request, days, message);
  }
}
