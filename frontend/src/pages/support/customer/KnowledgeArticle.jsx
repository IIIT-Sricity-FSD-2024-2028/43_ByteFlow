import { Link, useParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import EmptyState from '../components/EmptyState';
import { formatDateTime } from '../components/formatters';
import { supportLinks } from './links';
import styles from './support.module.css';

/**
 * KnowledgeArticle — GET /support/kb/:slug. The body is stored as plain text;
 * we render it as paragraph text nodes (no raw HTML injection).
 */
export default function KnowledgeArticle({ roleBase = '/farmer' }) {
  const links = supportLinks(roleBase);
  const { slug } = useParams();
  const articleQuery = useSupportQuery(() => api.getSupportKbArticle(slug), [slug]);

  const payload = articleQuery.data || {};
  const article = payload.article || payload;
  const paragraphs = String(article?.body || '')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  if (articleQuery.loading && !articleQuery.data) {
    return (
      <div className={styles.page}>
        <div className={styles.panel} role="status" aria-live="polite">
          Loading article…
        </div>
      </div>
    );
  }

  if (articleQuery.error && !articleQuery.data) {
    const notFound = /not found|404/i.test(articleQuery.error);
    return (
      <div className={styles.page}>
        <Link className={styles.backLink} to={links.kb}>
          <span aria-hidden="true">←</span> Back to help articles
        </Link>
        <EmptyState
          tone="error"
          title={notFound ? 'Article not found' : 'This article could not be loaded'}
          description={
            notFound
              ? 'It may have been unpublished. Browse the knowledge base for something similar, or ask support.'
              : articleQuery.error
          }
          actionLabel={notFound ? 'Browse all articles' : 'Try again'}
          actionHref={notFound ? links.kb : undefined}
          onAction={notFound ? undefined : () => articleQuery.reload()}
          secondaryLabel={notFound ? 'Create support ticket' : undefined}
          secondaryHref={notFound ? links.create : undefined}
        />
      </div>
    );
  }

  if (!article?.title) {
    return (
      <div className={styles.page}>
        <EmptyState
          title="Nothing to show"
          description="This article returned no content."
          actionLabel="Browse all articles"
          actionHref={links.kb}
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.kbLayout}>
        <Link className={styles.backLink} to={links.kb}>
          <span aria-hidden="true">←</span> Back to help articles
        </Link>

        <article className={styles.articleDetail}>
          <div className={styles.badgeRow}>
            {article.categoryName || article.category?.name ? (
              <span className={styles.kbCategory}>{article.categoryName || article.category?.name}</span>
            ) : null}
            <span className={styles.fieldHint}>Updated {formatDateTime(article.updatedAt)}</span>
          </div>

          <h1 className={styles.articleDetailTitle}>{article.title}</h1>
          {article.summary ? <p className={styles.articleLead}>{article.summary}</p> : null}

          <div className={styles.articleBody}>
            {paragraphs.length
              ? paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
              : <p>{String(article.body || '')}</p>}
          </div>

          <div className={styles.articleFooter}>
            <Link className="btn-primary" to={links.create}>
              Create support ticket
            </Link>
            <Link className="btn-secondary" to={links.kb}>
              Browse more articles
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
