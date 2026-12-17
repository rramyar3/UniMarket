-- UniMarket database schema (PostgreSQL). Running this file RESETS the database.
-- Mirrors the domain model: User (Student / Administrator), Category, Listing, Inquiry, Report.

DROP TABLE IF EXISTS reports, inquiries, listings, categories, users CASCADE;

CREATE TABLE users (
  user_id               SERIAL PRIMARY KEY,
  role                  VARCHAR(13)  NOT NULL CHECK (role IN ('student', 'administrator')),
  name                  VARCHAR(100) NOT NULL,
  email                 VARCHAR(255) NOT NULL UNIQUE,
  password_hash         VARCHAR(100) NOT NULL,            -- bcrypt hash, never the password (NFR-02)
  university_id         VARCHAR(30),                       -- Student only
  programme             VARCHAR(100),                      -- Student only
  deletion_requested_at TIMESTAMPTZ,                       -- Student only (NFR-06, US-13)
  active                BOOLEAN      NOT NULL DEFAULT TRUE, -- Administrator only
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  category_id SERIAL PRIMARY KEY,
  name        VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE listings (
  listing_id  SERIAL PRIMARY KEY,
  title       VARCHAR(100)  NOT NULL,
  description TEXT          NOT NULL,
  price       NUMERIC(10,2) NOT NULL CHECK (price > 0),
  condition   VARCHAR(20)   NOT NULL CHECK (condition IN ('New', 'Like new', 'Good', 'Fair', 'Poor')),
  image_ref   TEXT,                                         -- an image link only; no uploads in release 1
  status      VARCHAR(10)   NOT NULL CHECK (status IN ('Draft', 'Available', 'Reserved', 'Sold', 'Removed', 'Archived')),
  seller_id   INTEGER       NOT NULL REFERENCES users(user_id),
  category_id INTEGER       NOT NULL REFERENCES categories(category_id),
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_listings_status_created ON listings (status, created_at DESC);
CREATE INDEX idx_listings_category        ON listings (category_id);
CREATE INDEX idx_listings_seller          ON listings (seller_id);
CREATE INDEX idx_listings_title_lower     ON listings (lower(title));

CREATE TABLE inquiries (
  inquiry_id SERIAL PRIMARY KEY,
  listing_id INTEGER     NOT NULL REFERENCES listings(listing_id),
  sender_id  INTEGER     NOT NULL REFERENCES users(user_id),
  message    TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_inquiries_listing ON inquiries (listing_id, created_at DESC);

CREATE TABLE reports (
  report_id   SERIAL PRIMARY KEY,
  listing_id  INTEGER     NOT NULL REFERENCES listings(listing_id),
  reporter_id INTEGER     NOT NULL REFERENCES users(user_id),   -- "who filed" (found in the P4 consistency check)
  reviewer_id INTEGER     REFERENCES users(user_id),            -- 0..1: empty until an administrator reviews it
  reason      TEXT        NOT NULL,
  status      VARCHAR(10) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Resolved', 'Dismissed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);
-- One open report per student per listing (US-09, third acceptance criterion)
CREATE UNIQUE INDEX uq_open_report ON reports (listing_id, reporter_id) WHERE status = 'Open';
