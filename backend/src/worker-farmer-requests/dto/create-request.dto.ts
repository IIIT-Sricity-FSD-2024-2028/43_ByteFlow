export interface CreateWorkerFarmerRequestDto {
  farmerId: number;
}

export interface CreateFarmerInvitationDto {
  workerIdentifier: string;
  dailyWageRate: number;
}
