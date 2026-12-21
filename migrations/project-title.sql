-- 作品名はカットとは別に保存します。再実行しても編集中の作品名は変わりません。
CREATE TABLE IF NOT EXISTS storyboard_projects (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(120) NOT NULL DEFAULT '無題の作品',
    revision INT UNSIGNED NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO storyboard_projects (id) VALUES (1);
