import { Module } from '@nestjs/common';
import { ListInsurancePlansHandler } from './handlers/list-insurance-plans.handler';
import { QuoteInsuranceHandler } from './handlers/quote-insurance.handler';
import { InsuranceController } from './insurance.controller';

// Other modules reach this one only through the mediator: QuoteInsuranceQuery (orders).
@Module({
  controllers: [InsuranceController],
  providers: [ListInsurancePlansHandler, QuoteInsuranceHandler],
})
export class InsuranceModule {}
