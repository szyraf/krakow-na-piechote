import { Module } from '@nestjs/common';
import { AttractionCatalog } from './attraction-catalog';
import { AttractionsAdminController } from './attractions-admin.controller';
import { AttractionsController } from './attractions.controller';
import { FindAttractionHandler } from './handlers/find-attraction.handler';
import { GetAttractionDetailHandler } from './handlers/get-attraction-detail.handler';
import { ImportFromWikipediaHandler } from './handlers/import-from-wikipedia.handler';
import { ListActiveAttractionsHandler } from './handlers/list-active-attractions.handler';
import { ListAllAttractionsHandler } from './handlers/list-all-attractions.handler';
import { ListAttractionsHandler } from './handlers/list-attractions.handler';
import { ListCategoriesHandler } from './handlers/list-categories.handler';
import { ListEventsHandler } from './handlers/list-events.handler';
import { UpdateAttractionHandler } from './handlers/update-attraction.handler';

// Other modules reach this one only through the mediator:
// FindAttractionQuery, ListActiveAttractionsQuery and ListEventsQuery.
@Module({
  controllers: [AttractionsController, AttractionsAdminController],
  providers: [
    AttractionCatalog,
    FindAttractionHandler,
    ListCategoriesHandler,
    ListAttractionsHandler,
    ListActiveAttractionsHandler,
    GetAttractionDetailHandler,
    ListEventsHandler,
    ListAllAttractionsHandler,
    UpdateAttractionHandler,
    ImportFromWikipediaHandler,
  ],
})
export class AttractionsModule {}
