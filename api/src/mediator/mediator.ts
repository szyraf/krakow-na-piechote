import { Injectable } from '@nestjs/common';

/**
 * A message for exactly one handler: a query (reads) or a command (changes something).
 * `TResult` is what `Mediator.send` returns for it.
 */
export abstract class Request<TResult> {
  /** Never set (`declare` emits nothing): only carries the result type for the compiler. */
  declare readonly resultType: () => TResult;
}

type ResultOf<R> = R extends Request<infer T> ? T : never;

export interface RequestHandler<R extends Request<unknown>> {
  execute(request: R): ResultOf<R>;
}

type RequestClass<R extends Request<unknown> = Request<unknown>> = abstract new (...args: never[]) => R;

const handledRequest = new WeakMap<Function, RequestClass>();

/** Marks the class as the handler of one request type. The mediator finds it among the providers at startup. */
export function Handles<R extends Request<unknown>>(request: RequestClass<R>) {
  return (handler: new (...args: never[]) => RequestHandler<R>): void => {
    handledRequest.set(handler, request);
  };
}

/** The request type a class handles, or undefined when it is not a handler. */
export const requestHandledBy = (handlerClass: Function): RequestClass | undefined => handledRequest.get(handlerClass);

/** Delivers each request to its one handler and returns the handler's result. Synchronous, like the handlers. */
@Injectable()
export class Mediator {
  private readonly handlers = new Map<Function, RequestHandler<Request<unknown>>>();

  register(handler: object): void {
    const request = requestHandledBy(handler.constructor);
    if (!request) throw new Error(`${handler.constructor.name} has no @Handles() decorator.`);
    if (this.handlers.has(request)) throw new Error(`${request.name} already has a handler.`);
    this.handlers.set(request, handler as RequestHandler<Request<unknown>>);
  }

  send<T>(request: Request<T>): T {
    const handler = this.handlers.get(request.constructor);
    if (!handler) throw new Error(`No handler registered for ${request.constructor.name}.`);
    return handler.execute(request) as T;
  }
}
