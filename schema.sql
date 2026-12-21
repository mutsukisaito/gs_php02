-- phpMyAdminで課題用DBを選んでから、初回に実行します。
CREATE TABLE storyboard_cuts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    composition MEDIUMBLOB NULL,
    still MEDIUMBLOB NULL, -- 開始フレーム
    end_frame MEDIUMBLOB NULL,
    end_optional TINYINT UNSIGNED NOT NULL DEFAULT 0,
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

-- 作品名はカットとは別に保存します。再実行しても編集中の作品名は変わりません。
CREATE TABLE IF NOT EXISTS storyboard_projects (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(120) NOT NULL DEFAULT '無題の作品',
    revision INT UNSIGNED NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO storyboard_projects (id) VALUES (1);
