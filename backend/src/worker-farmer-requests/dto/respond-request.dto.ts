export interface RespondRequestDto {
  status: "accepted" | "rejected";
  rejectionReason?: string;
}
