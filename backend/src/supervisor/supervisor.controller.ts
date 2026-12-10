import { Body, Controller, Delete, Get, HttpCode, Ip, Param, ParseIntPipe, Post, Put, Res, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { BasicDto, LocationDto } from '../farmer/farmer.dto';
import { CurrentUser, DuringOnboarding, RequirePermission, RequireRoles } from '../rbac/decorators';
import { Permission, Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { ApplicationService } from './application.service';
import { CertificationsDto, DocumentReviewDto, IdentityCheckDto, IdentityDto, NotesDto, QualificationsDto, ReasonDto, SubmitDto, UploadDto } from './dto';
import { FileStore, MAX_FILE_BYTES, Upload } from './files';
import { DEGREE_SEEDS, INSTITUTION_SEEDS } from './reference.data';
import { ReviewService } from './review.service';
import { SupervisorDocument } from './supervisor.entity';

function send(files: FileStore, document: SupervisorDocument, response: Response) {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  return new StreamableFile(files.read(document.storedName), {
    type: document.mime,
    disposition: `inline; filename*=UTF-8''${encodeURIComponent(document.originalName)}`,
    length: document.size,
  });
}

@ApiTags('Supervisor application')
@ApiCookieAuth()
@DuringOnboarding(Role.Supervisor)
@Controller('supervisor')
export class SupervisorController {
  constructor(private readonly applications: ApplicationService, private readonly files: FileStore) {}

  @Get('reference')
  reference() {
    return { degrees: DEGREE_SEEDS, institutions: INSTITUTION_SEEDS.map(({ name, state }) => ({ name, state })) };
  }

  @Get('application')
  get(@CurrentUser() user: User) {
    return this.applications.get(user.id);
  }

  @Put('application/about')
  about(@CurrentUser() user: User, @Body() dto: BasicDto) {
    return this.applications.saveAbout(user.id, dto);
  }

  @Put('application/qualifications')
  qualifications(@CurrentUser() user: User, @Body() dto: QualificationsDto) {
    return this.applications.saveQualifications(user.id, dto);
  }

  @Put('application/certifications')
  certifications(@CurrentUser() user: User, @Body() dto: CertificationsDto) {
    return this.applications.saveCertifications(user.id, dto);
  }

  @Put('application/identity')
  identity(@CurrentUser() user: User, @Body() dto: IdentityDto) {
    return this.applications.saveIdentity(user.id, dto);
  }

  @Put('workplace')
  workplace(@CurrentUser() user: User, @Body() dto: LocationDto) {
    return this.applications.saveWorkplace(user.id, dto);
  }

  @Post('documents')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 4 } }))
  upload(@CurrentUser() user: User, @Body() dto: UploadDto, @UploadedFile() file?: Upload) {
    return this.applications.upload(user.id, dto, file);
  }

  @Delete('documents/:id')
  remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.applications.removeDocument(user.id, id);
  }

  @Get('documents/:id')
  async document(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Res({ passthrough: true }) response: Response) {
    return send(this.files, await this.applications.ownDocument(user.id, id), response);
  }

  @Post('application/submit')
  @HttpCode(200)
  submit(@CurrentUser() user: User, @Body() dto: SubmitDto) {
    return this.applications.submit(user, dto);
  }
}

const Reviewers = () => RequireRoles(Role.VerificationAdmin, Role.SuperAdmin);
const CanView = () => RequirePermission(Permission.VerificationView);
const CanReview = () => RequirePermission(Permission.VerificationReview);

@ApiTags('Supervisor verification')
@ApiCookieAuth()
@Reviewers()
@Controller('verification/applications')
export class VerificationController {
  constructor(private readonly reviews: ReviewService, private readonly files: FileStore) {}

  @Get() @CanView()
  list() {
    return this.reviews.list();
  }

  @Get(':id') @CanView()
  detail(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User) {
    return this.reviews.detail(id, user);
  }

  @Get(':id/documents/:documentId') @CanView()
  async document(@Param('id', ParseIntPipe) id: number, @Param('documentId', ParseIntPipe) documentId: number,
    @CurrentUser() user: User, @Ip() ip: string, @Res({ passthrough: true }) response: Response) {
    return send(this.files, await this.reviews.document(id, documentId, user, ip), response);
  }

  @Post(':id/claim') @HttpCode(200) @CanReview()
  claim(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Ip() ip: string) {
    return this.reviews.claim(id, user, ip);
  }

  @Post(':id/release') @HttpCode(200) @CanReview()
  release(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Ip() ip: string) {
    return this.reviews.release(id, user, ip);
  }

  @Put(':id/documents/:documentId/review') @CanReview()
  reviewDocument(@Param('id', ParseIntPipe) id: number, @Param('documentId', ParseIntPipe) documentId: number,
    @CurrentUser() user: User, @Body() dto: DocumentReviewDto, @Ip() ip: string) {
    return this.reviews.reviewDocument(id, documentId, user, dto, ip);
  }

  @Put(':id/identity-check') @CanReview()
  identity(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Body() dto: IdentityCheckDto, @Ip() ip: string) {
    return this.reviews.identityCheck(id, user, dto, ip);
  }

  @Put(':id/notes') @CanReview()
  notes(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Body() dto: NotesDto, @Ip() ip: string) {
    return this.reviews.notes(id, user, dto.notes, ip);
  }

  @Post(':id/approve') @HttpCode(200) @CanReview()
  approve(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Ip() ip: string) {
    return this.reviews.approve(id, user, ip);
  }

  @Post(':id/request-info') @HttpCode(200) @CanReview()
  requestInfo(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Body() { reason }: ReasonDto, @Ip() ip: string) {
    return this.reviews.requestInfo(id, user, reason, ip);
  }

  @Post(':id/reject') @HttpCode(200) @CanReview()
  reject(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Body() { reason }: ReasonDto, @Ip() ip: string) {
    return this.reviews.reject(id, user, reason, ip);
  }

  @Post(':id/suspend') @HttpCode(200) @CanReview()
  suspend(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Body() { reason }: ReasonDto, @Ip() ip: string) {
    return this.reviews.suspend(id, user, reason, ip);
  }

  @Post(':id/reinstate') @HttpCode(200) @CanReview()
  reinstate(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: User, @Ip() ip: string) {
    return this.reviews.reinstate(id, user, ip);
  }
}
