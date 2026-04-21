CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    message VARCHAR(500) NOT NULL,
    type VARCHAR(50) NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    user_id VARCHAR(255) NOT NULL,
    project_name VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    action_url VARCHAR(255),
    FOREIGN KEY (user_id) REFERENCES users(username) ON DELETE CASCADE
);

CREATE INDEX idx_notifications_user_read ON notifications(user_id, read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);