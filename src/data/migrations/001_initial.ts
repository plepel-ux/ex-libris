import type { Migration } from './types';

/**
 * Initial schema. NEVER change this file once released – add a new migration instead.
 * See CLAUDE.md section 5 for the data model description.
 */
export const m001: Migration = {
  version: 1,
  name: 'initial',
  up: async (db) => {
    await db.exec(`
CREATE TABLE genres (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  is_builtin INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT,
  title_sort TEXT NOT NULL,
  isbn10 TEXT,
  isbn13 TEXT,
  publisher TEXT,
  edition_year INTEGER,
  first_publish_year INTEGER,
  page_count INTEGER,
  language TEXT,
  description TEXT,
  genre_id TEXT REFERENCES genres(id) ON DELETE SET NULL,
  category TEXT CHECK (category IN ('fiction','nonfiction')),
  series_name TEXT,
  series_index TEXT,
  cover_file TEXT,
  cover_source TEXT CHECK (cover_source IN ('openlibrary','user')),
  source TEXT,
  source_work_id TEXT,
  source_edition_id TEXT,
  source_cover_id INTEGER,
  status TEXT NOT NULL DEFAULT 'none'
    CHECK (status IN ('none','want_to_read','reading','paused','finished','abandoned')),
  reading_list_pos REAL,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  rank INTEGER,
  edited_fields TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_books_status ON books(status);
CREATE INDEX idx_books_title_sort ON books(title_sort);
CREATE INDEX idx_books_isbn13 ON books(isbn13);
CREATE INDEX idx_books_isbn10 ON books(isbn10);
CREATE INDEX idx_books_work ON books(source_work_id);
CREATE INDEX idx_books_created ON books(created_at);

CREATE TABLE authors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_sort TEXT NOT NULL,
  name_norm TEXT NOT NULL,
  source_author_id TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_authors_norm ON authors(name_norm);

CREATE TABLE book_authors (
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (book_id, author_id)
);
CREATE INDEX idx_book_authors_author ON book_authors(author_id);

CREATE TABLE reading_sessions (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('reading','paused','finished','abandoned')),
  started_on TEXT,
  started_precision TEXT CHECK (started_precision IN ('day','month','year')),
  finished_on TEXT,
  finished_precision TEXT CHECK (finished_precision IN ('day','month','year')),
  progress_pages INTEGER,
  progress_percent REAL,
  rating INTEGER CHECK (rating BETWEEN 0 AND 10),
  review TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_book ON reading_sessions(book_id);
CREATE INDEX idx_sessions_finished ON reading_sessions(status, finished_on);

CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES reading_sessions(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('note','quote')),
  text TEXT NOT NULL,
  page TEXT,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_notes_book ON notes(book_id);

CREATE TABLE subjects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_norm TEXT NOT NULL UNIQUE
);
CREATE TABLE book_subjects (
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, subject_id)
);
CREATE INDEX idx_book_subjects_subject ON book_subjects(subject_id);

CREATE TABLE tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_norm TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE TABLE book_tags (
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, tag_id)
);
CREATE INDEX idx_book_tags_tag ON book_tags(tag_id);

CREATE TABLE shelves (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE shelf_books (
  shelf_id TEXT NOT NULL REFERENCES shelves(id) ON DELETE CASCADE,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  position REAL,
  added_at TEXT NOT NULL,
  PRIMARY KEY (shelf_id, book_id)
);
CREATE INDEX idx_shelf_books_book ON shelf_books(book_id);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);
  },
};
