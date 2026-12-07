import { Module } from '@nestjs/common';
import { ListInsurancePlansHandler } from './handlers/list-insurance-plans.handler';
import { QuoteInsuranceHandler } from './handlers/quote-insurance.handler';
import { InsuranceController } from './insurance.controller';

@Module({
  controllers: [InsuranceController],
  providers: [ListInsurancePlansHandler, QuoteInsuranceHandler],
  exports: [QuoteInsuranceHandler], // pricing an insurance line of an order
})
export class InsuranceModule {}
