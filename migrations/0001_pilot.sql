-- ISO local opening dates, UTC milliseconds for instants and CAD for money.
CREATE TABLE venues (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  area TEXT NOT NULL CHECK (area IN ('Granville', 'Gastown', 'Yaletown')),
  address TEXT NOT NULL,
  skytrain TEXT,
  ageLimit TEXT,
  hours TEXT,
  dressCode TEXT,
  door TEXT CHECK (door IN ('Strict', 'Smart casual', 'Casual')),
  beerMin REAL,
  beerMax REAL,
  cocktailMin REAL,
  cocktailMax REAL,
  menuNote TEXT,
  menuUrl TEXT,
  vibes TEXT NOT NULL CHECK (json_valid(vibes) AND json_type(vibes) = 'array'),
  genres TEXT NOT NULL CHECK (json_valid(genres) AND json_type(genres) = 'array'),
  ticketUrl TEXT,
  website TEXT,
  instagram TEXT,
  sources TEXT NOT NULL CHECK (json_valid(sources) AND json_type(sources) = 'array' AND json_array_length(sources) > 0),
  lastVerified TEXT NOT NULL CHECK (date(lastVerified) IS lastVerified),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  CHECK ((beerMin IS NULL) = (beerMax IS NULL) AND (beerMin IS NULL OR (beerMin >= 0 AND beerMin <= beerMax))),
  CHECK ((cocktailMin IS NULL) = (cocktailMax IS NULL) AND (cocktailMin IS NULL OR (cocktailMin >= 0 AND cocktailMin <= cocktailMax))),
  CHECK ((beerMin IS NULL AND cocktailMin IS NULL) OR (menuUrl IS NOT NULL AND menuUrl LIKE 'https://%'))
) STRICT;

CREATE TABLE tonight (
  venueId TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  date TEXT NOT NULL CHECK (date(date) IS date AND strftime('%w',date) IN ('5','6')),
  act TEXT,
  genre TEXT,
  cover REAL CHECK (cover BETWEEN 0 AND 2000),
  guestlist TEXT,
  opens TEXT,
  closes TEXT,
  verdict INTEGER CHECK (verdict BETWEEN 1 AND 5),
  reason TEXT,
  queue TEXT,
  sourceUrl TEXT,
  checkedOn TEXT CHECK (checkedOn IS NULL OR date(checkedOn) IS checkedOn),
  updatedAt INTEGER NOT NULL,
  sample INTEGER NOT NULL DEFAULT 0 CHECK (sample IN (0,1)),
  PRIMARY KEY (venueId,date),
  CHECK ((verdict IS NULL) = (reason IS NULL)),
  CHECK ((sourceUrl IS NULL) = (checkedOn IS NULL)),
  CHECK ((sourceUrl IS NOT NULL AND sourceUrl LIKE 'https://%') OR
    coalesce(act,genre,cover,guestlist,opens,closes,verdict,reason,queue) IS NULL)
) STRICT;
CREATE INDEX tonight_by_date ON tonight(date,venueId);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  googleSub TEXT UNIQUE,
  email TEXT NOT NULL COLLATE NOCASE,
  displayName TEXT NOT NULL CHECK(length(displayName) BETWEEN 1 AND 40),
  role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
  createdAt INTEGER NOT NULL,
  sample INTEGER NOT NULL DEFAULT 0 CHECK (sample IN (0,1)),
  CHECK(googleSub IS NOT NULL OR id IN ('demo-user','demo-admin') OR sample = 1)
) STRICT;

CREATE TABLE sessions (
  tokenHash TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expiresAt INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_by_user ON sessions(userId);
CREATE INDEX sessions_by_expiry ON sessions(expiresAt);

CREATE TABLE favourites (
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venueId TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  PRIMARY KEY(userId,venueId)
) STRICT;

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venueId TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  night TEXT NOT NULL CHECK (date(night) IS night AND strftime('%w',night) IN ('5','6')),
  coverPaid REAL NOT NULL CHECK (coverPaid BETWEEN 0 AND 2000),
  drinks INTEGER NOT NULL CHECK (drinks BETWEEN 0 AND 50),
  predrank INTEGER NOT NULL CHECK (predrank IN (0,1)),
  busy INTEGER NOT NULL CHECK (busy BETWEEN 1 AND 5),
  worth INTEGER NOT NULL CHECK (worth BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '' CHECK(length(comment)<=160),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  submittedAt INTEGER NOT NULL,
  sample INTEGER NOT NULL DEFAULT 0 CHECK (sample IN (0,1)),
  UNIQUE (userId,venueId,night)
) STRICT;
CREATE INDEX reports_public ON reports(status,venueId,night DESC,submittedAt DESC);
CREATE INDEX reports_queue ON reports(status,submittedAt);
CREATE INDEX reports_median ON reports(venueId,coverPaid) WHERE status='approved';

-- Ranking within each venue handles odd/even populations including zero cover.
-- Filtering before the windows prevents pending reports influencing the denominator.
CREATE VIEW approved_summary AS
  WITH ranked AS (
    SELECT venueId, coverPaid, busy, worth, night, sample,
      row_number() OVER (PARTITION BY venueId ORDER BY coverPaid) AS pos,
      count(*) OVER (PARTITION BY venueId) AS total
    FROM reports WHERE status='approved'
  )
  SELECT venueId, count(*) AS count, max(night) AS lastDate,
      round(avg(CASE WHEN pos IN ((total+1)/2,(total+2)/2) THEN coverPaid END),2) AS medianCover,
      round(avg(busy),1) AS busy, round(avg(worth),1) AS worth, max(sample) AS sample
  FROM ranked GROUP BY venueId;

CREATE TABLE flags (
  reportId TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  submittedAt INTEGER NOT NULL,
  PRIMARY KEY (reportId,userId)
) STRICT;
CREATE INDEX flags_by_user ON flags(userId);
CREATE TRIGGER report_revised AFTER UPDATE ON reports BEGIN
  DELETE FROM flags WHERE reportId = NEW.id;
END;

CREATE TABLE claims (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venueId TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK(length(message) BETWEEN 5 AND 600),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','resolved','dismissed')),
  submittedAt INTEGER NOT NULL,
  sample INTEGER NOT NULL DEFAULT 0 CHECK (sample IN (0,1))
) STRICT;
CREATE INDEX claims_queue ON claims(status,submittedAt);
CREATE INDEX claims_by_user ON claims(userId);

CREATE TABLE waitlist (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  createdAt INTEGER NOT NULL
) STRICT;

CREATE TABLE rate_limits (
  bucket TEXT NOT NULL,
  slot INTEGER NOT NULL,
  userId TEXT REFERENCES users(id) ON DELETE CASCADE,
  hits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket,slot)
) STRICT;
CREATE INDEX limits_by_slot ON rate_limits(slot);
CREATE INDEX limits_by_user ON rate_limits(userId);
