import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AttractionCatalog } from './attraction-catalog';
import { AttractionsAdminController } from './attractions-admin.controller';
import { AttractionsController } from './attractions.controller';
import { GetAttractionDetailHandler } from './handlers/get-attraction-detail.handler';
import { ImportFromWikipediaHandler } from './handlers/import-from-wikipedia.handler';
import { ListActiveAttractionsHandler } from './handlers/list-active-attractions.handler';
import { ListAllAttractionsHandler } from './handlers/list-all-attractions.handler';
import { ListAttractionsHandler } from './handlers/list-attractions.handler';
import { ListCategoriesHandler } from './handlers/list-categories.handler';
import { ListEventsHandler } from './handlers/list-events.handler';
import { UpdateAttractionHandler } from './handlers/update-attraction.handler';

@Module({
  imports: [AuthModule],
  controllers: [AttractionsController, AttractionsAdminController],
  providers: [
    AttractionCatalog,
    ListCategoriesHandler,
    ListAttractionsHandler,
    ListActiveAttractionsHandler,
    GetAttractionDetailHandler,
    ListEventsHandler,
    ListAllAttractionsHandler,
    UpdateAttractionHandler,
    ImportFromWikipediaHandler,
  ],
  exports: [AttractionCatalog],
})
export class AttractionsModule {}
