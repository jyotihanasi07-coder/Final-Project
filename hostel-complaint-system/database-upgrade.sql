-- Optional: the app applies this itself on startup. Existing rows are kept.
USE hostel_db;
ALTER TABLE complaints MODIFY status VARCHAR(20);
CREATE TABLE IF NOT EXISTS feedback (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  complaint_id BIGINT NOT NULL,          -- many feedback rows per complaint (one per resolution)
  attempt INT NOT NULL,
  satisfied BIT NOT NULL,
  rating INT, category VARCHAR(255), comment VARCHAR(1000), image_path VARCHAR(255),
  created_at DATETIME(6),
  UNIQUE (complaint_id, attempt),
  FOREIGN KEY (complaint_id) REFERENCES complaints(id)
);
