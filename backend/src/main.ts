import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { FileLoggerService } from "./common/logging/file-logger.service";
import { initStore } from "./common/data-store";
import * as path from "path";

import { json, urlencoded } from "express";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  const logger = app.get(FileLoggerService);
  app.useLogger(logger);

  app.use(json({ limit: "50mb" }));
  app.use(urlencoded({ extended: true, limit: "50mb" }));

  await initStore();

  app.useStaticAssets(path.join(__dirname, "..", "..", "frontend"));
  app.useStaticAssets(path.join(process.cwd(), "uploads"), {
    prefix: "/uploads/",
  });

  app.enableCors({
    origin: (origin, callback) => {
      const allowed = process.env.CORS_ORIGINS?.split(",") ?? [];
      if (
        !origin ||
        allowed.length === 0 ||
        allowed.includes(origin) ||
        allowed.includes("*")
      ) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-role", "x-user-id"],
  });

  app.setGlobalPrefix("api");

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle("ByteFlow Farm Management API")
    .setDescription(
      "Farm Operations & Activity Management Platform API Documentation",
    )
    .setVersion("1.0")
    .addApiKey(
      {
        type: "apiKey",
        name: "x-role",
        in: "header",
        description:
          "User role for authorization (Superuser/Supervisor/Farmer/Worker)",
      },
      "x-role",
    )
    .addTag("Users", "User management - Workers, Farmers, Supervisors")
    .addTag("Tasks", "Task management - Assignment and tracking")
    .addTag("Crops", "Crop planning and field management")
    .addTag("Resources", "Resource and inventory management")
    .addTag("AgriBazaar", "Agricultural marketplace product catalog")
    .addTag("Issues", "Issue reporting and tracking")
    .addTag("Attendance", "Worker attendance tracking")
    .addTag("Wages", "Worker wage calculation")
    .addTag("Leaves", "Leave application and approval")
    .addTag("Finance", "Financial tracking and summary")
    .addTag("Messages", "User internal messaging and chat")
    .addTag("Authentication", "User login and registration")
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(
    `ByteFlow API running on http://localhost:${port}/api`,
    "Bootstrap",
  );
  logger.log(
    `Swagger docs at http://localhost:${port}/api/docs`,
    "Bootstrap",
  );
}
bootstrap();
