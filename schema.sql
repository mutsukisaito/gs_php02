-- phpMyAdminで課題用DBを選んでから、初回に実行します。
CREATE TABLE storyboard_cuts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    composition MEDIUMBLOB NULL,
    still MEDIUMBLOB NULL,
    seconds DECIMAL(7,2) NULL,
    CONSTRAINT chk_seconds CHECK (seconds > 0),
    description TEXT NOT NULL,
    prompt TEXT NOT NULL,
    materials TEXT NOT NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 最初の1カット。削除後に再読み込みしても復活しません。
INSERT INTO storyboard_cuts (description, prompt, materials) VALUES ('', '', '');
