export function normalizeDate(date: any): string | undefined {
  if (!date) return undefined;
  if (typeof date === "string") {
    return date.split("T")[0];
  }
  if (date instanceof Date) {
    return date.toISOString().split("T")[0];
  }
  return String(date).split("T")[0];
}

export function normalizeDateFields<T extends Record<string, any>>(obj: T): T {
  const dateFields = [
    "date",
    "sowingDate",
    "plantingDate",
    "harvestDate",
    "deadline",
    "dueDate",
    "startDate",
    "endDate",
    "createdAt",
    "updatedAt",
    "submittedAt",
    "checkIn",
    "checkOut",
    "paymentDate",
    "inspectionDate",
    "followUpDate",
    "joinedDate",
  ];

  const normalized = { ...obj };

  for (const field of dateFields) {
    if (
      field in normalized &&
      normalized[field] !== undefined &&
      normalized[field] !== null
    ) {
      (normalized as any)[field] = normalizeDate(normalized[field]);
    }
  }

  return normalized;
}
