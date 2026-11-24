import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap() {
  if (process.env.NODE_ENV === 'production' && (process.env.ADMIN_PASSWORD ?? '').length < 10) {
    console.error('Ustaw ADMIN_PASSWORD (min. 10 znaków)');
    process.exit(1);
  }
  // trustProxy: the web app forwards the visitor's address in x-forwarded-for.
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ trustProxy: true }));
  app.setGlobalPrefix('api');
  // 0.0.0.0: in Docker the web container reaches the API from another address. The port itself is not published.
  await app.listen(process.env.PORT ?? 4000, '0.0.0.0');
}
bootstrap();
