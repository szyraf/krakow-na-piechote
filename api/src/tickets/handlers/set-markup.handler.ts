import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import type { MarkupSetting } from '../tickets.contract';

/** The global markup, applied to every offer without its own and to insurance. */
export class SetMarkupCommand extends Request<MarkupSetting> {
  constructor(readonly percent: number) {
    super();
  }
}

@Injectable()
@Handles(SetMarkupCommand)
export class SetMarkupHandler implements RequestHandler<SetMarkupCommand> {
  constructor(private readonly db: DatabaseService) {}

  execute({ percent }: SetMarkupCommand): MarkupSetting {
    this.db.data.settings.markupPercent = percent;
    this.db.save();
    return { markupPercent: percent };
  }
}
