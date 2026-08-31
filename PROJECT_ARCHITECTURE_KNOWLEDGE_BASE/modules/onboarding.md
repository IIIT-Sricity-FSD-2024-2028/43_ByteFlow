# Onboarding module

## Purpose

Farmer onboarding status and a guard.

## Files

- `backend/src/onboarding/onboarding.controller.ts`
- `backend/src/onboarding/onboarding.service.ts`
- `backend/src/onboarding/farmer-onboarding.guard.ts`
- `backend/src/onboarding/*.spec.ts`

## Endpoints

- `GET /api/onboarding/status`

## Behaviour

- `OnboardingService.getStatus` returns the current farmer's profile completion state.
- `FarmerOnboardingGuard` is used elsewhere (e.g. by `UsersController`) to enforce that the farmer has completed their profile.
- The module has the most test coverage in the project (3 spec files).
