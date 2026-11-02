import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Brackets } from "typeorm";
import { SupportKbArticle } from "./entities/support-kb-article.entity";
import { ResolvedActor } from "./support.access";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";
import {
  CreateKbArticleDto,
  KbQueryDto,
  UpdateKbArticleDto,
} from "./dto/admin.dto";

function slugify(value: string): string {
  const base = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
  return base || "article";
}

@Injectable()
export class SupportKbService {
  constructor(@Inject(SUPPORT_REPOS) private readonly repos: SupportRepos) {}

  private search(qb: any, q?: string) {
    if (!q) return qb;
    const pattern = `%${q}%`;
    return qb.andWhere(
      new Brackets((where) => {
        where
          .where("a.title ILIKE :pattern", { pattern })
          .orWhere("a.summary ILIKE :pattern", { pattern })
          .orWhere("a.body ILIKE :pattern", { pattern });
      }),
    );
  }

  /** Customer-facing list: published articles only. */
  async listPublished(query: KbQueryDto) {
    const qb = this.repos.articles
      .createQueryBuilder("a")
      .where("a.is_published = true")
      .orderBy("a.published_at", "DESC")
      .addOrderBy("a.id", "DESC")
      .limit(Math.min(100, Math.max(1, Number(query.limit) || 50)));
    if (query.categoryId) {
      qb.andWhere("a.category_id = :categoryId", {
        categoryId: Number(query.categoryId),
      });
    }
    this.search(qb, query.q);
    return qb.getMany();
  }

  async getPublishedBySlug(slug: string) {
    const article = await this.repos.articles.findOne({
      where: { slug: String(slug), isPublished: true },
    });
    if (!article) throw new NotFoundException("Article not found");
    return article;
  }

  async listAll() {
    return this.repos.articles.find({ order: { updatedAt: "DESC" } });
  }

  private async uniqueSlug(title: string, exceptId?: number): Promise<string> {
    const base = slugify(title);
    let candidate = base;
    let suffix = 2;
    for (let guard = 0; guard < 200; guard += 1) {
      const clash = await this.repos.articles.findOne({
        where: { slug: candidate },
      });
      if (!clash || Number(clash.id) === Number(exceptId || 0)) return candidate;
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    throw new ConflictException("Could not generate a unique article slug");
  }

  async create(dto: CreateKbArticleDto, actor: ResolvedActor) {
    const slug = await this.uniqueSlug(dto.title);
    const published = Boolean(dto.isPublished);
    const article = this.repos.articles.create({
      slug,
      title: dto.title,
      summary: dto.summary,
      body: dto.body,
      categoryId: dto.categoryId ?? null,
      isPublished: published,
      publishedAt: published ? new Date() : null,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as any);
    return this.repos.articles.save(article);
  }

  async update(id: number, dto: UpdateKbArticleDto, actor: ResolvedActor) {
    const article = await this.repos.articles.findOne({ where: { id: Number(id) } });
    if (!article) throw new NotFoundException("Article not found");
    if (dto.title && dto.title !== article.title) {
      article.title = dto.title;
      // The slug is derived once, on create. Re-deriving it here broke every
      // already-published URL (`/<role>/support/kb/:slug`) the moment an author
      // corrected a typo in the title — customers with the old link got a 404.
      // A published URL is a public identifier, so it stays stable (contract §4.8
      // fixes uniqueness, not mutability; §7 deep-links assume stability).
    }
    if (dto.summary !== undefined) article.summary = dto.summary;
    if (dto.body !== undefined) article.body = dto.body;
    if (dto.categoryId !== undefined) article.categoryId = dto.categoryId ?? null;
    if (dto.isPublished !== undefined) {
      article.isPublished = dto.isPublished;
      article.publishedAt = dto.isPublished ? article.publishedAt || new Date() : null;
    }
    article.updatedBy = actor.userId;
    return this.repos.articles.save(article);
  }

  async publish(id: number, actor: ResolvedActor) {
    const article = await this.repos.articles.findOne({ where: { id: Number(id) } });
    if (!article) throw new NotFoundException("Article not found");
    article.isPublished = true;
    article.publishedAt = article.publishedAt || new Date();
    article.updatedBy = actor.userId;
    return this.repos.articles.save(article);
  }

  async unpublish(id: number, actor: ResolvedActor) {
    const article = await this.repos.articles.findOne({ where: { id: Number(id) } });
    if (!article) throw new NotFoundException("Article not found");
    article.isPublished = false;
    article.publishedAt = null;
    article.updatedBy = actor.userId;
    return this.repos.articles.save(article);
  }
}
