<?php
require __DIR__ . '/common.php';

// 一覧では画像本体を読み込まず、必要になった1枚だけを返します。
$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
$column = imageColumn($_GET['kind'] ?? null);
if (!$id || $id < 1) {
    fail(400, 'カット番号が不正です。');
}
$stmt = connectDb()->prepare("SELECT $column FROM storyboard_cuts WHERE id = ?");
$stmt->execute([$id]);
$image = $stmt->fetchColumn();
if (!$image) {
    fail(404, '画像がありません。');
}
header('Content-Type: image/jpeg');
header("Content-Disposition: inline; filename=\"$column-$id.jpg\"");
echo $image;
