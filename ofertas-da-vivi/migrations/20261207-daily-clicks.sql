-- One aggregate row per product and day, no visitor identifiers.
CREATE TABLE IF NOT EXISTS vivi_offer_click_days (
  day DATE NOT NULL,
  offer_id TEXT NOT NULL,
  title TEXT NOT NULL,
  clicks BIGINT NOT NULL DEFAULT 0,
  verified_clicks BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, offer_id)
);
