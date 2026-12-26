import index from './data/articles.json';
import { AREAS, GUIDES, REGIONS, articlesFor } from './regions';
import { type DocId, MUSCLE_DOCS, SKIN_DOCS } from './structures';

const meta = index as Record<string, { title: string; updated: string | null }>;
export const docTitle = (id: DocId): string | null => GUIDES[id]?.title ?? meta[id]?.title ?? null;

/** 어디선가 연결된 글 전부. 병명 검색에 쓴다. */
export const ALL_DOCS: DocId[] = [...new Set([...REGIONS.flatMap((r) => articlesFor(r.id)), ...MUSCLE_DOCS, ...SKIN_DOCS, ...AREAS.flatMap((a) => [...a.articles, ...(a.extra ?? [])])])];
const plain = (s: string) => s.toLowerCase().replace(/[\s·]/g, '');
export const searchDocs = (query: string) => { const q = plain(query); return q ? ALL_DOCS.filter((d) => plain(docTitle(d) ?? '').includes(q)) : []; };
