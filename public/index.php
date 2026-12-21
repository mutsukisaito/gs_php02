<?php
require __DIR__ . '/common.php';
require __DIR__ . '/cuts.php';
require __DIR__ . '/project.php';
$token = csrfToken();
// まず一覧を読み込み、下のHTMLでJavaScriptへ渡します。
$db = connectDb();
$project = loadProject($db);
$cuts = listCuts($db);
// HTML属性の中で引用符や < などが特別な意味を持たないようにします。
$initialData = htmlspecialchars(json_encode($cuts, JSON_THROW_ON_ERROR), ENT_QUOTES, 'UTF-8');
?>
<!doctype html>
<html lang="ja">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf" content="<?= $token ?>">
    <title>絵コンテ進捗表</title>
    <link rel="stylesheet" href="editor.css?v=<?= filemtime(__DIR__ . '/editor.css') ?>">
    <!-- editor.jsから必要な部品を読み込み、HTMLが完成してから実行します。 -->
    <script type="module" src="editor.js?v=<?= filemtime(__DIR__ . '/editor.js') ?>"></script>
</head>
<body>
<svg class="icons" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <symbol id="upload" viewBox="0 0 24 24"><path d="M12 16V2m-6 6 6-6 6 6M3 16v5h18v-5"/></symbol>
    <symbol id="download" viewBox="0 0 24 24"><path d="M12 2v14m-6-6 6 6 6-6M3 17v4h18v-4"/></symbol>
    <symbol id="trash" viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></symbol>
    <symbol id="check" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2"/><path d="m7 12 3 3 7-7"/></symbol>
</svg>
<header>
    <div class="top"><h1>絵コンテ進捗表</h1><span id="status" role="status"></span></div>
    <div class="summary">
        <label>作品名 <input id="project-title" maxlength="120" placeholder="無題の作品"
            aria-describedby="title-error" data-revision="<?= (int)$project['revision'] ?>"
            value="<?= htmlspecialchars($project['title'], ENT_QUOTES, 'UTF-8') ?>"></label>
        <span>進捗</span><span><strong id="percent">0</strong>%</span>
        <progress value="0" max="100" aria-label="作品の進捗"></progress>
        <span id="duration"></span>
    </div>
    <div id="title-error" class="error" role="alert"></div>
</header>
<main>
    <div class="grid heading" aria-hidden="true">
        <span>進捗</span><span>カット</span>
        <span>動画 <small>このブラウザのみ</small></span><span>構図</span><span>開始フレーム</span><span>終了フレーム</span>
        <span class="seconds-heading">秒数</span><span>内容</span><span>静止画生成プロンプト</span><span>AIに渡す素材</span>
    </div>
    <div id="cuts" data-cuts="<?= $initialData ?>"></div>
</main>
<button id="add" data-limit="<?= MAX_CUTS ?>"><b>＋</b> カット追加 <span id="count"></span></button>
<noscript>編集にはJavaScriptを有効にしてください。</noscript>
<!-- カットごとに同じ部品を複製して使います。 -->
<template id="row">
    <section class="grid cut">
        <div class="done"><span>未</span><svg aria-label="完了" role="img"><use href="#check"/></svg></div>
        <span class="number"></span>
        <!-- 動画には送信用のnameを付けず、ブラウザ内で扱います。 -->
        <div class="movie">
            <div class="picture">
                <button class="choose" title="動画はサーバーに送らず、このブラウザに保存します">
                    <svg><use href="#upload"/></svg>動画アップロード
                </button>
                <input hidden type="file" accept="video/mp4,video/webm,video/quicktime,.mov">
                <video hidden controls playsinline preload="metadata" aria-label="動画プレビュー"></video>
                <div class="tools" hidden>
                    <button aria-label="動画を外す" title="動画を外す">×</button>
                    <a download aria-label="動画をダウンロード" title="動画をダウンロード"><svg><use href="#download"/></svg></a>
                </div>
            </div>
            <small role="status"></small>
        </div>
        <div class="composition"></div>
        <!-- これまでの静止画を開始フレームに引き継ぎます。 -->
        <div class="still"></div>
        <div class="end-frame">
            <div class="end-image"></div>
            <label class="optional"><input type="checkbox" aria-label="終了フレーム不要">不要</label>
        </div>
        <input name="seconds" aria-label="秒数" type="number" step="0.01" min="0.01" max="99999.99">
        <textarea name="description" aria-label="内容" maxlength="10000"></textarea>
        <textarea name="prompt" aria-label="静止画生成プロンプト" maxlength="10000"></textarea>
        <textarea name="materials" aria-label="AIに渡す素材" maxlength="10000"></textarea>
        <button class="delete" title="カットを削除" aria-label="カットを削除"><svg><use href="#trash"/></svg></button>
        <div class="error" role="alert"></div>
    </section>
</template>
<template id="picture">
    <div class="picture">
        <button class="choose" title="JPEG・PNG（8MBまで）">
            <svg><use href="#upload"/></svg>画像アップロード
        </button>
        <input hidden type="file" accept="image/png,image/jpeg">
        <img hidden alt="">
        <div class="tools" hidden>
            <button title="画像を外す">×</button>
            <a download title="画像をダウンロード"><svg><use href="#download"/></svg></a>
        </div>
    </div>
</template>
</body>
</html>
