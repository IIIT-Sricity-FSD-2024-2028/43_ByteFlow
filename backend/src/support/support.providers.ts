import { Provider } from "@nestjs/common";
import { getDataSourceToken } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { SupportAttachment } from "./entities/support-attachment.entity";
import { SupportCategory } from "./entities/support-category.entity";
import { SupportFeedback } from "./entities/support-feedback.entity";
import { SupportKbArticle } from "./entities/support-kb-article.entity";
import { SupportMessage } from "./entities/support-message.entity";
import { SupportSettings } from "./entities/support-settings.entity";
import { SupportSlaPolicy } from "./entities/support-sla-policy.entity";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SupportTicketHistory } from "./entities/support-ticket-history.entity";

export const SUPPORT_REPOS = "SUPPORT_REPOS";

/**
 * `Repository<T>`'s `create()` is overloaded with an array signature first,
 * so a loosely-typed argument (e.g. a value from a DTO) resolves to `T[]` and
 * every downstream call turns into a type error. Support code only ever
 * creates single rows, so this narrow view keeps the CRUD calls type-safe.
 */
export type SupportRepository<T> = Omit<Repository<T>, "create" | "save"> & {
  create(values: Partial<T>): T;
  save(values: Partial<T>): Promise<T>;
};

export interface SupportRepos {
  dataSource: DataSource;
  users: SupportRepository<User>;
  tickets: SupportRepository<SupportTicket>;
  messages: SupportRepository<SupportMessage>;
  attachments: SupportRepository<SupportAttachment>;
  history: SupportRepository<SupportTicketHistory>;
  feedback: SupportRepository<SupportFeedback>;
  categories: SupportRepository<SupportCategory>;
  policies: SupportRepository<SupportSlaPolicy>;
  settings: SupportRepository<SupportSettings>;
  articles: SupportRepository<SupportKbArticle>;
}

function repo<T>(dataSource: DataSource, entity: new () => T): SupportRepository<T> {
  return dataSource.getRepository(entity) as unknown as SupportRepository<T>;
}

/**
 * One repository bundle keeps the service constructors small (and makes the
 * services trivial to instantiate against a real test DataSource).
 */
export const supportReposProvider: Provider = {
  provide: SUPPORT_REPOS,
  inject: [getDataSourceToken()],
  useFactory: (dataSource: DataSource): SupportRepos => ({
    dataSource,
    users: repo(dataSource, User),
    tickets: repo(dataSource, SupportTicket),
    messages: repo(dataSource, SupportMessage),
    attachments: repo(dataSource, SupportAttachment),
    history: repo(dataSource, SupportTicketHistory),
    feedback: repo(dataSource, SupportFeedback),
    categories: repo(dataSource, SupportCategory),
    policies: repo(dataSource, SupportSlaPolicy),
    settings: repo(dataSource, SupportSettings),
    articles: repo(dataSource, SupportKbArticle),
  }),
};
