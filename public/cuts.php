<?php
// 絵コンテのデータを読み書きする関数です。ブラウザから届く値の検査は呼び出し元で行います。

// 一覧では画像の有無だけを取得し、画像本体はimage.phpから必要なときに読みます。
function listCuts(PDO $db): array
{
    $sql = 'SELECT id, revision, seconds, description, prompt, materials,
                   composition IS NOT NULL AS composition, still IS NOT NULL AS still,
                   end_frame IS NOT NULL AS end_frame, end_optional
            FROM storyboard_cuts ORDER BY id';
    return $db->query($sql)->fetchAll();
}

// 上限の確認からINSERTまでを1つの処理にして、別タブの同時追加を待たせます。
function addCut(PDO $db): ?int
{
    $db->beginTransaction();
    try {
        $ids = $db->query('SELECT id FROM storyboard_cuts ORDER BY id FOR UPDATE')->fetchAll();
        if (count($ids) >= MAX_CUTS) {
            $db->rollBack();
            return null;
        }
        $db->exec("INSERT INTO storyboard_cuts (description, prompt, materials) VALUES ('', '', '')");
        $newId = (int)$db->lastInsertId();
        $db->commit();
        return $newId;
    } catch (Throwable $error) {
        // 途中で失敗したら変更を取り消して、共通のエラー処理に渡します。
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }
}

// 更新・削除の条件は共通です。IDと版番号がどちらも一致した行だけを変更します。
function changeCut(PDO $db, int $id, int $revision, string $sql, array $values): bool
{
    $stmt = $db->prepare($sql . ' WHERE id=? AND revision=?');
    // ? に渡す値の末尾に、検索条件のIDと版番号を付け加えます。
    $stmt->execute([...$values, $id, $revision]);
    return $stmt->rowCount() === 1;
}

function updateCut(PDO $db, int $id, int $revision, array $fields): bool
{
    $sql = 'UPDATE storyboard_cuts SET seconds=?, description=?, prompt=?, materials=?, revision=revision+1';
    return changeCut($db, $id, $revision, $sql, $fields);
}

// 列名はimageColumnで確認済みの構図、開始フレーム、終了フレームです。画像を外すときはNULLを渡します。
function updateImage(PDO $db, int $id, int $revision, string $column, ?string $image): bool
{
    $sql = "UPDATE storyboard_cuts SET $column=?, revision=revision+1";
    return changeCut($db, $id, $revision, $sql, [$image]);
}

// 「不要」の切り替えでは登録済みの画像を消しません。
function updateEndOptional(PDO $db, int $id, int $revision, int $optional): bool
{
    $sql = 'UPDATE storyboard_cuts SET end_optional=?, revision=revision+1';
    return changeCut($db, $id, $revision, $sql, [$optional]);
}

function readImage(PDO $db, int $id, string $column): ?string
{
    $stmt = $db->prepare("SELECT $column FROM storyboard_cuts WHERE id=?");
    $stmt->execute([$id]);
    $image = $stmt->fetchColumn();
    return $image === false ? null : $image;
}

function deleteCut(PDO $db, int $id, int $revision): bool
{
    return changeCut($db, $id, $revision, 'DELETE FROM storyboard_cuts', []);
}
