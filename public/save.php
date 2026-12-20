<?php
require __DIR__ . '/common.php';
require __DIR__ . '/upload.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail(405, 'POSTで送信してください。');
}
if (!hash_equals(csrfToken(), $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
    fail(403, 'ページの有効期限が切れました。入力を控えて再読み込みしてください。');
}

$db = connectDb();
$action = $_POST['action'] ?? '';
header('Content-Type: application/json; charset=utf-8');

// INSERTで空行を追加し、DBが付けた番号をブラウザに返します。
if ($action === 'add') {
    // 件数の確認から追加までをひとまとめにし、別タブの同時追加を待たせます。
    $db->beginTransaction();
    $ids = $db->query('SELECT id FROM storyboard_cuts ORDER BY id FOR UPDATE')->fetchAll();
    if (count($ids) >= MAX_CUTS) {
        $db->rollBack();
        fail(409, 'カットは最大' . MAX_CUTS . '件です。別タブで追加した場合は再読み込みしてください。');
    }
    $db->exec("INSERT INTO storyboard_cuts (description, prompt, materials) VALUES ('', '', '')");
    $newId = (int)$db->lastInsertId();
    $db->commit();
    exit(json_encode(['id' => $newId, 'revision' => 1]));
}

$id = filter_input(INPUT_POST, 'id', FILTER_VALIDATE_INT);
$revision = filter_input(INPUT_POST, 'revision', FILTER_VALIDATE_INT);
if (!$id || $id < 1 || !$revision || $revision < 1) {
    fail(400, '保存先を確認できません。');
}

// 入力値をSQLに直接つなげず、? の位置に後から渡します。
if ($action === 'text') {
    $seconds = $_POST['seconds'] ?? null;
    if (!is_string($seconds) || ($seconds !== '' &&
        (!preg_match('/^[0-9]{1,5}(\.[0-9]{1,2})?$/D', $seconds) || (float)$seconds <= 0))) {
        fail(422, '秒数は0.01〜99999.99で入力してください。');
    }
    $values = [$seconds === '' ? null : $seconds];
    foreach (['description', 'prompt', 'materials'] as $key) {
        $text = $_POST[$key] ?? null;
        if (!is_string($text) || !mb_check_encoding($text, 'UTF-8') || mb_strlen($text) > 10000) {
            fail(422, '各欄は1万文字以内で入力してください。');
        }
        $values[] = $text;
    }
    $sql = 'UPDATE storyboard_cuts SET seconds=?, description=?, prompt=?, materials=?, revision=revision+1';
} elseif ($action === 'upload' || $action === 'remove') {
    $column = imageColumn($_POST['kind'] ?? null);
    $values = [$action === 'upload' ? uploadedJpeg() : null];
    $sql = "UPDATE storyboard_cuts SET $column=?, revision=revision+1";
} elseif ($action === 'delete') {
    $values = [];
    $sql = 'DELETE FROM storyboard_cuts';
} else {
    fail(400, '未対応の操作です。');
}

// 読み込んだときと同じ版だけを更新します。別タブの変更を上書きしません。
$stmt = $db->prepare($sql . ' WHERE id=? AND revision=?');
$stmt->execute([...$values, $id, $revision]);
if ($stmt->rowCount() !== 1) {
    fail(409, '別の編集がありました。入力を控えて再読み込みしてください。');
}
echo json_encode(['revision' => $revision + 1]);
