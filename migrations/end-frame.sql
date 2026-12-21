-- 既存DBに一度だけ実行します。登録済みの静止画は still 列のまま開始フレームとして使います。
ALTER TABLE storyboard_cuts
    ADD COLUMN end_frame MEDIUMBLOB NULL,
    ADD COLUMN end_optional TINYINT UNSIGNED NOT NULL DEFAULT 0;
