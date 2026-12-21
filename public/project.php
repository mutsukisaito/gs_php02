<?php
// 今は1作品だけを扱います。カットが0件でも、この作品の情報は残ります。
function loadProject(PDO $db): array
{
    return $db->query('SELECT title, revision FROM storyboard_projects WHERE id = 1')->fetch();
}

function updateProjectTitle(PDO $db, string $title, int $revision): bool
{
    // 画面を開いた後で誰かが更新した場合、版番号が違うので上書きされません。
    $statement = $db->prepare(
        'UPDATE storyboard_projects SET title = ?, revision = revision + 1
         WHERE id = 1 AND revision = ?'
    );
    $statement->execute([$title, $revision]);
    return $statement->rowCount() === 1;
}
