import {
  Controller,
  Get,
  Headers,
  ForbiddenException,
} from "@nestjs/common";
import { ApiTags, ApiHeader } from "@nestjs/swagger";
import { OnboardingService } from "./onboarding.service";

@ApiTags("Onboarding")
@ApiHeader({ name: "x-role", description: "User role", required: true })
@ApiHeader({ name: "x-user-id", description: "User ID", required: true })
@Controller("onboarding")
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  // Intentionally NOT guarded by FarmerOnboardingGuard: this endpoint is how
  // the frontend (and the route guard) learns the farmer's lock state, so it
  // must remain readable even while the farmer is still locked.
  @Get("status")
  async getStatus(@Headers("x-user-id") userIdStr: string) {
    const userId = parseInt(userIdStr, 10);
    if (!userId) {
      throw new ForbiddenException("User ID is required in header x-user-id");
    }
    return this.onboardingService.getFarmerOnboarding(userId);
  }
}
