import { Global, Module, OnModuleInit } from '@nestjs/common';
import { DiscoveryModule, DiscoveryService } from '@nestjs/core';
import { Mediator, requestHandledBy } from './mediator';

/**
 * Global: every module can send requests without importing the module that handles them.
 * Handlers are plain providers of their own module, marked with `@Handles()`; nothing has to export them.
 */
@Global()
@Module({ imports: [DiscoveryModule], providers: [Mediator], exports: [Mediator] })
export class MediatorModule implements OnModuleInit {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly mediator: Mediator,
  ) {}

  onModuleInit(): void {
    for (const wrapper of this.discovery.getProviders()) {
      if (wrapper.metatype && wrapper.instance && requestHandledBy(wrapper.metatype)) this.mediator.register(wrapper.instance);
    }
  }
}
