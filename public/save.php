<?php
require __DIR__ . '/common.php';
require __DIR__ . '/upload.php';
require __DIR__ . '/cuts.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail(405, 'POSTで送信してください。');
}
if (!hash_equals(csrfToken(), $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
    fail(403, 'ページの有効期限が切れました。入力を控えて再読み込みしてください。');
}

// 画面から届いた秒数と文章を確認し、SQLの ? と同じ順番にまとめます。
function validateFields(array $input): array
{
    $seconds = $input['seconds'] ?? null;
    if (!is_string($seconds) || ($seconds !== '' &&
        (!preg_match('/^[0-9]{1,5}(\.[0-9]{1,2})?$/D', $seconds) || (float)$seconds <= 0))) {
        fail(422, '秒数は0.01〜99999.99で入力してください。');
    }
    $values = [$seconds === '' ? null : $seconds];
    foreach (['description', 'prompt', 'materials'] as $key) {
        $text = $input[$key] ?? null;
        if (!is_string($text) || !mb_check_encoding($text, 'UTF-8') || mb_strlen($text) > 10000) {
            fail(422, '各欄は1万文字以内で入力してください。');
        }
        $values[] = $text;
    }
    return $values;
}

$action = $_POST['action'] ?? '';
header('Content-Type: application/json; charset=utf-8');

// 新規追加にはIDがないので、他の操作より先に処理します。
if ($action === 'add') {
    $newId = addCut(connectDb());
    if ($newId === null) {
        fail(409, 'カットは最大' . MAX_CUTS . '件です。別タブで追加した場合は再読み込みしてください。');
    }
    exit(json_encode(['id' => $newId, 'revision' => 1]));
}

$id = filter_input(INPUT_POST, 'id', FILTER_VALIDATE_INT);
$revision = filter_input(INPUT_POST, 'revision', FILTER_VALIDATE_INT);
if (!$id || $id < 1 || !$revision || $revision < 1) {
    fail(400, '保存先を確認できません。');
}

// 操作ごとに必要な値を取り出します。SQLはcuts.phpにまとめています。
if ($action === 'text') {
    $fields = validateFields($_POST);
    $saved = updateCut(connectDb(), $id, $revision, $fields);
} elseif ($action === 'upload' || $action === 'remove') {
    $column = imageColumn($_POST['kind'] ?? null);
    $image = $action === 'upload' ? uploadedJpeg() : null;
    $saved = updateImage(connectDb(), $id, $revision, $column, $image);
} elseif ($action === 'delete') {
    $saved = deleteCut(connectDb(), $id, $revision);
} else {
    fail(400, '未対応の操作です。');
}

// 他のタブなどで更新された行を古い情報で上書きしません。
if (!$saved) {
    fail(409, '別の編集がありました。入力を控えて再読み込みしてください。');
}
echo json_encode(['revision' => $revision + 1]);
