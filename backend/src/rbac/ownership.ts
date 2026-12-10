import { NotFoundException } from '@nestjs/common';

// Record ownership is strict: no role bypasses it. Others' records look like they do not exist.
export function assertOwnership(userId: number, ownerId: number | null | undefined, message = 'Record not found') {
  if (!ownerId || userId !== ownerId) throw new NotFoundException(message);
}
