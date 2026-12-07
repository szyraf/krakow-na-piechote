import { ResetDataHandler } from './admin/handlers/reset-data.handler';
import { ProposeChangesHandler } from './assistant/handlers/propose-changes.handler';
import { AttractionCatalog } from './attractions/attraction-catalog';
import { FindAttractionHandler } from './attractions/handlers/find-attraction.handler';
import { GetAttractionDetailHandler } from './attractions/handlers/get-attraction-detail.handler';
import { ImportFromWikipediaHandler } from './attractions/handlers/import-from-wikipedia.handler';
import { ListActiveAttractionsHandler } from './attractions/handlers/list-active-attractions.handler';
import { ListAllAttractionsHandler } from './attractions/handlers/list-all-attractions.handler';
import { ListAttractionsHandler } from './attractions/handlers/list-attractions.handler';
import { ListCategoriesHandler } from './attractions/handlers/list-categories.handler';
import { ListEventsHandler } from './attractions/handlers/list-events.handler';
import { UpdateAttractionHandler } from './attractions/handlers/update-attraction.handler';
import { Accounts } from './auth/accounts';
import { CreateGuestHandler } from './auth/handlers/create-guest.handler';
import { EnsureSeedUsersHandler } from './auth/handlers/ensure-seed-users.handler';
import { FindSessionUserHandler } from './auth/handlers/find-session-user.handler';
import { GetUserNameHandler } from './auth/handlers/get-user-name.handler';
import { LoginHandler } from './auth/handlers/login.handler';
import { LogoutHandler } from './auth/handlers/logout.handler';
import { RegisterHandler } from './auth/handlers/register.handler';
import { UpgradeGuestHandler } from './auth/handlers/upgrade-guest.handler';
import { Sessions } from './auth/sessions';
import { testDb } from './database/testing';
import { ListInsurancePlansHandler } from './insurance/handlers/list-insurance-plans.handler';
import { QuoteInsuranceHandler } from './insurance/handlers/quote-insurance.handler';
import { Mediator, type Request } from './mediator/mediator';
import { CancelOrderHandler } from './orders/handlers/cancel-order.handler';
import { CheckTicketHandler } from './orders/handlers/check-ticket.handler';
import { GetOrderHandler } from './orders/handlers/get-order.handler';
import { GetSalesSummaryHandler } from './orders/handlers/get-sales-summary.handler';
import { ListAdminOrdersHandler } from './orders/handlers/list-admin-orders.handler';
import { ListOrdersHandler } from './orders/handlers/list-orders.handler';
import { PlaceOrderHandler } from './orders/handlers/place-order.handler';
import { FindAlternativesHandler } from './planner/handlers/find-alternatives.handler';
import { GeneratePlanHandler } from './planner/handlers/generate-plan.handler';
import { ReschedulePlanHandler } from './planner/handlers/reschedule-plan.handler';
import { DeleteReviewHandler } from './reviews/handlers/delete-review.handler';
import { ListReviewsHandler } from './reviews/handlers/list-reviews.handler';
import { SaveReviewHandler } from './reviews/handlers/save-review.handler';
import { ReviewView } from './reviews/review-view';
import { GetTicketsForDateHandler } from './tickets/handlers/get-tickets-for-date.handler';
import { ListAdminOffersHandler } from './tickets/handlers/list-admin-offers.handler';
import { ListLowestPricesHandler } from './tickets/handlers/list-lowest-prices.handler';
import { PriceOfferHandler } from './tickets/handlers/price-offer.handler';
import { QuoteCartHandler } from './tickets/handlers/quote-cart.handler';
import { SetMarkupHandler } from './tickets/handlers/set-markup.handler';
import { SuggestTicketsHandler } from './tickets/handlers/suggest-tickets.handler';
import { UpdateOfferHandler } from './tickets/handlers/update-offer.handler';
import { OfferCatalog } from './tickets/offer-catalog';
import { GetTourHandler } from './tours/handlers/get-tour.handler';
import { ListToursHandler } from './tours/handlers/list-tours.handler';
import { CreateTripHandler } from './trips/handlers/create-trip.handler';
import { DeleteTripHandler } from './trips/handlers/delete-trip.handler';
import { GetSharedTripHandler } from './trips/handlers/get-shared-trip.handler';
import { GetTripHandler } from './trips/handlers/get-trip.handler';
import { ListTripsHandler } from './trips/handlers/list-trips.handler';
import { UpdateTripHandler } from './trips/handlers/update-trip.handler';
import { TripRows } from './trips/trip-rows';

/**
 * The application without HTTP, on a fresh in-memory database, for unit tests: every handler registered with one mediator.
 * Tests run under tsx, which emits no decorator metadata, so Nest cannot build the constructors itself.
 * Seed users are not created: send `EnsureSeedUsersCommand` when a test needs them.
 */
export function testApp() {
  const db = testDb();
  const mediator = new Mediator();

  const accounts = new Accounts(db);
  const sessions = new Sessions(db);
  const attractions = new AttractionCatalog(db);
  const offers = new OfferCatalog(db, mediator);
  const tripRows = new TripRows(db, mediator);
  const reviewView = new ReviewView(mediator);

  const handlers = [
    // auth
    new CreateGuestHandler(db, sessions),
    new RegisterHandler(accounts, sessions),
    new LoginHandler(accounts, sessions),
    new UpgradeGuestHandler(db, accounts),
    new LogoutHandler(db),
    new FindSessionUserHandler(db, accounts),
    new EnsureSeedUsersHandler(db, accounts),
    new GetUserNameHandler(accounts),
    // attractions
    new FindAttractionHandler(attractions),
    new ListCategoriesHandler(attractions),
    new ListAttractionsHandler(attractions),
    new ListActiveAttractionsHandler(attractions),
    new GetAttractionDetailHandler(attractions),
    new ListEventsHandler(attractions),
    new ListAllAttractionsHandler(attractions),
    new UpdateAttractionHandler(db, attractions),
    new ImportFromWikipediaHandler(db, attractions),
    // tickets
    new PriceOfferHandler(offers),
    new GetTicketsForDateHandler(mediator, offers),
    new ListLowestPricesHandler(mediator, offers),
    new SuggestTicketsHandler(mediator, offers),
    new QuoteCartHandler(mediator, offers),
    new ListAdminOffersHandler(offers),
    new UpdateOfferHandler(db, offers),
    new SetMarkupHandler(db),
    // tours, insurance, planner
    new ListToursHandler(db, mediator),
    new GetTourHandler(db, mediator),
    new ListInsurancePlansHandler(db),
    new QuoteInsuranceHandler(db),
    new GeneratePlanHandler(mediator),
    new ReschedulePlanHandler(mediator),
    new FindAlternativesHandler(mediator),
    // orders
    new PlaceOrderHandler(db, mediator),
    new ListOrdersHandler(db),
    new GetOrderHandler(db),
    new CancelOrderHandler(db),
    new CheckTicketHandler(db),
    new GetSalesSummaryHandler(db, mediator),
    new ListAdminOrdersHandler(db, mediator),
    // trips, reviews, assistant, admin
    new CreateTripHandler(db, tripRows),
    new ListTripsHandler(db, tripRows),
    new GetTripHandler(tripRows),
    new UpdateTripHandler(db, tripRows),
    new DeleteTripHandler(db, tripRows),
    new GetSharedTripHandler(db, tripRows),
    new ListReviewsHandler(db, reviewView),
    new SaveReviewHandler(db, mediator, reviewView),
    new DeleteReviewHandler(db),
    new ProposeChangesHandler(mediator),
    new ResetDataHandler(db, mediator),
  ];
  for (const handler of handlers) mediator.register(handler);

  const send = <T>(request: Request<T>): T => mediator.send(request);
  return { db, send };
}
