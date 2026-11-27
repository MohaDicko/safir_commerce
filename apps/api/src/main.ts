import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
    }),
  );
  app.enableCors({
    origin: true,
    credentials: true,
  });

  const port = Number(process.env.API_PORT || 4000);
  await app.listen(port);
  console.log(`Safir Commerce API démarrée sur http://localhost:${port}/api`);
  console.log(`SAP Integration Suite : S/4HANA OData v4 & SAP Business One Service Layer v2`);
}

bootstrap();
