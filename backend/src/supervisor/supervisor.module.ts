import { Module } from '@nestjs/common';
import { ApplicationService } from './application.service';
import { FileStore } from './files';
import { ReviewService } from './review.service';
import { SupervisorController, VerificationController } from './supervisor.controller';

@Module({ controllers: [SupervisorController, VerificationController], providers: [ApplicationService, ReviewService, FileStore] })
export class SupervisorModule {}
