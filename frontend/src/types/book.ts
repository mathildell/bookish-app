// Book types matching backend schemas

export interface BookCard {
  id: number;
  title: string;
  authors: string[];
  series_name?: string | null;
  series_index?: number | null;
  cover_uri?: string | null;
  status?: string | null;
  goodreads_rating?: number | null;
  indexed: boolean;
}

export interface BookDetail extends BookCard {
  publisher?: string | null;
  tags: string[];
  genres: string[];
  time_period: string[];
  tropes: string[];
  characters: string[];
  sex_themes: string[];
  goodreads_id?: string | null;
  /** File formats that can be downloaded, e.g. ["EPUB"]. */
  formats?: string[];
  goodreads_rating?: number | null;
  word_count?: number | null;
  page_count?: number | null;
  date_added?: string | null;
  date_read?: string | null;
  netgalley_deadline?: string | null;
  blurb?: string | null;
  personal_notes?: string | null;
  obsidian_review?: string | null;
}

export interface BooksListResponse {
  cards: BookCard[];
  total: number;
  offset: number;
  indexed_total: number;
  indexed_unknown?: boolean; // true when ChromaDB is down and index status may be unreliable
}

// Chat types

export interface ChatMessage {
  readLimit?: number; // % of the book searchable when the question was asked
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  /** Reasoning-model output, streamed while the answer is still empty. */
  thinking?: string;
  /** How long the answer took to generate, from sending the question. */
  elapsedMs?: number;
  /** True when `content` holds a failure notice rather than an answer. */
  error?: boolean;
}

export interface Citation {
  calibre_id?: number;
  title: string;
}

// ARC types

export interface ArcBook {
  calibre_id: number;
  title: string;
  authors: string[];
  cover_uri?: string | null;
  netgalley_deadline?: string | null;
  days_past_due: number;
  overdue: boolean;
  has_notes: boolean;
  has_review: boolean;
}

// Filter metadata

export interface FacetValue {
  value: string;
  /** Books with this value, across the whole library. */
  count: number;
}

export interface FilterMetadata {
  statuses: string[];
  /** Values of each facet column: genres, time_period, tropes, sex_themes, characters. */
  facets: Record<string, FacetValue[]>;
}
