import { Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { tokenIsCurrent, tokenUserId } from "../../auth/session-version";

/** Checks that a signed token still belongs to a live session. */
@Injectable()
export class SessionService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async isCurrent(payload: { sub?: unknown; tv?: unknown }): Promise<boolean> {
    const id = tokenUserId(payload?.sub);
    if (!id) return false;
    const [row] = await this.dataSource.query(
      `SELECT token_version, deleted_at FROM users WHERE id = $1`,
      [id],
    );
    return Boolean(row) && !row.deleted_at && tokenIsCurrent(payload?.tv, row.token_version);
  }
}
