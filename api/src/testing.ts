import { ResetDataHandler } from './admin/handlers/reset-data.handler';
import { ProposeChangesHandler } from './assistant/handlers/propose-changes.handler';
import { AttractionCatalog } from './attractions/attraction-catalog';
import { GetAttractionDetailHandler } from './attractions/handlers/get-attraction-detail.handler';
import { ImportFromWikipediaHandler } from './attractions/handlers/import-from-wikipedia.handler';
import { ListAttractionsHandler } from './attractions/handlers/list-attractions.handler';
import { ListCategoriesHandler } from './attractions/handlers/list-categories.handler';
import { UpdateAttractionHandler } from './attractions/handlers/update-attraction.handler';
import { Accounts } from './auth/accounts';
import { CreateGuestHandler } from './auth/handlers/create-guest.handler';
import { EnsureSeedUsersHandler } from './auth/handlers/ensure-seed-users.handler';
import { FindSessionUserHandler } from './auth/handlers/find-session-user.handler';
import { GetUserNameHandler } from './auth/handlers/get-user-name.handler';
import { LoginHandler } from './auth/handlers/login.handler';
import { LogoutHandler } from './auth/handlers/logout.handler';
import { RegisterHandler } from './auth/handlers/register.handler';
import { StartSessionHandler } from './auth/handlers/start-session.handler';
import { UpgradeGuestHandler } from './auth/handlers/upgrade-guest.handler';
import { testDb } from './database/testing';
import { QuoteInsuranceHandler } from './insurance/handlers/quote-insurance.handler';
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
 * Every handler wired by hand on a fresh in-memory database, for unit tests.
 * Tests run under tsx, which emits no decorator metadata, so Nest cannot inject the constructors itself.
 * Seed users are not created: call `auth.ensureSeedUsers.execute()` when a test needs them.
 */
export function testApp() {
  const db = testDb();

  const accounts = new Accounts(db);
  const startSession = new StartSessionHandler(db);
  const getUserName = new GetUserNameHandler(accounts);
  const ensureSeedUsers = new EnsureSeedUsersHandler(db, accounts);
  const auth = {
    createGuest: new CreateGuestHandler(db, startSession),
    register: new RegisterHandler(accounts, startSession),
    login: new LoginHandler(accounts, startSession),
    upgradeGuest: new UpgradeGuestHandler(db, accounts),
    logout: new LogoutHandler(db),
    findSessionUser: new FindSessionUserHandler(db, accounts),
    getUserName,
    ensureSeedUsers,
  };

  const catalog = new AttractionCatalog(db);
  const attractions = {
    catalog,
    listCategories: new ListCategoriesHandler(catalog),
    list: new ListAttractionsHandler(catalog),
    detail: new GetAttractionDetailHandler(catalog),
    update: new UpdateAttractionHandler(db, catalog),
    importFromWikipedia: new ImportFromWikipediaHandler(db, catalog),
  };

  const offers = new OfferCatalog(db, catalog);
  const tickets = {
    offers,
    forDate: new GetTicketsForDateHandler(catalog, offers),
    lowestPrices: new ListLowestPricesHandler(catalog, offers),
    suggest: new SuggestTicketsHandler(catalog, offers),
    quote: new QuoteCartHandler(catalog, offers),
    adminOffers: new ListAdminOffersHandler(offers),
    updateOffer: new UpdateOfferHandler(db, offers),
    setMarkup: new SetMarkupHandler(db),
  };

  const tours = { list: new ListToursHandler(db, catalog), get: new GetTourHandler(db, catalog) };

  const quoteInsurance = new QuoteInsuranceHandler(db);
  const orders = {
    place: new PlaceOrderHandler(db, catalog, offers, quoteInsurance),
    list: new ListOrdersHandler(db),
    get: new GetOrderHandler(db),
    cancel: new CancelOrderHandler(db),
    checkTicket: new CheckTicketHandler(db),
    salesSummary: new GetSalesSummaryHandler(db, catalog, offers),
    adminList: new ListAdminOrdersHandler(db, getUserName),
  };

  const generatePlan = new GeneratePlanHandler(catalog);
  const reschedulePlan = new ReschedulePlanHandler(catalog);
  const planner = { generate: generatePlan, reschedule: reschedulePlan, alternatives: new FindAlternativesHandler(catalog) };

  const tripRows = new TripRows(db, catalog, reschedulePlan);
  const trips = {
    create: new CreateTripHandler(db, tripRows),
    list: new ListTripsHandler(db, tripRows),
    get: new GetTripHandler(tripRows),
    update: new UpdateTripHandler(db, tripRows),
    remove: new DeleteTripHandler(db, tripRows),
    shared: new GetSharedTripHandler(db, tripRows),
  };

  const reviewView = new ReviewView(getUserName);
  const reviews = {
    list: new ListReviewsHandler(db, reviewView),
    save: new SaveReviewHandler(db, catalog, reviewView),
    remove: new DeleteReviewHandler(db),
  };

  const assistant = { propose: new ProposeChangesHandler(generatePlan, catalog) };
  const admin = { reset: new ResetDataHandler(db, ensureSeedUsers) };

  return { db, auth, attractions, tickets, tours, orders, planner, trips, reviews, assistant, admin };
}
