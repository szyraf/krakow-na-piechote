import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import type { MarkupSetting } from '../tickets.contract';

/** The global markup, applied to every offer without its own and to insurance. */
@Injectable()
export class SetMarkupHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(percent: number): MarkupSetting {
    this.db.data.settings.markupPercent = percent;
    this.db.save();
    return { markupPercent: percent };
  }
}
