import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { FileLoggerService } from "./common/logging/file-logger.service";
import { ensureSeedAccounts } from "./database/seed";
import * as path from "path";

import { json, urlencoded, Request, Response, NextFunction } from "express";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  const logger = app.get(FileLoggerService);
  app.useLogger(logger);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );
  // CSP intentionally disabled: legacy frontend contains inline scripts/styles.
  // Future hardening should migrate to nonce/hash-based CSP.

  const port = Number(process.env.PORT) || 3000;

  const corsOrigins = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const selfOrigin = `http://localhost:${port}`;

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }

      if (
        origin === selfOrigin ||
        corsOrigins.includes(origin) ||
        corsOrigins.includes("*")
      ) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-role",
      "x-user-id",
      "x-test-date",
    ],
  });

  // Handle favicon.ico requests to avoid 404 logs
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === "/favicon.ico") {
      return res.status(204).end();
    }
    next();
  });

  // 10 MB is intentionally retained because legacy supervisor-document
  // uploads use base64 JSON. A smaller limit would break that flow.
  app.use(json({ limit: "10mb" }));
  app.use(urlencoded({ extended: true, limit: "10mb" }));

  if (!process.env.JWT_SECRET && process.env.NODE_ENV !== "test") {
    throw new Error(
      "JWT_SECRET is not set. Copy backend/.env.example to backend/.env and generate a strong secret.",
    );
  }

  // Everything the UI serves comes from the React app in frontend/ (the
  // Vite build output). The archived vanilla HTML/CSS/JS UI lives in
  // frontend_V0/ and is intentionally not served.
  const frontendDist = path.join(__dirname, "..", "..", "frontend", "dist");

  app.useStaticAssets(frontendDist, { index: "index.html" });

  // Serve uploaded files at /uploads/*
  app.useStaticAssets(path.join(process.cwd(), "uploads"), {
    prefix: "/uploads/",
  });

  // SPA fallback for React Router: any GET that is not an API call, not an
  // uploaded file, and does not point at a real asset gets index.html so
  // deep links such as /admin/super/users survive a hard refresh.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestPath = req.path;
    const isApi =
      requestPath === "/api" || requestPath.startsWith("/api/");
    const isUpload =
      requestPath === "/uploads" || requestPath.startsWith("/uploads/");

    if (
      (req.method !== "GET" && req.method !== "HEAD") ||
      isApi ||
      isUpload ||
      path.extname(requestPath)
    ) {
      return next();
    }

    res.sendFile(path.join(frontendDist, "index.html"), (err) => {
      if (err) next();
    });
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
          "User role for authorization (Admin/Supervisor/Farmer/Worker)",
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

  try {
    const dataSource = app.get(DataSource);
    await ensureSeedAccounts(dataSource);
  } catch (seedErr: any) {
    logger.warn(`Auto-seed check: ${seedErr?.message || seedErr}`);
  }

  await app.listen(port);
  console.log(`ByteFlow API running on: http://localhost:${port}/api`);
  console.log(`Swagger docs at: http://localhost:${port}/api/docs`);
}
bootstrap();
