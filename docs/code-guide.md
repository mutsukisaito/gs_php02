# 絵コンテ進捗表のコードを初めて読むときに

まずは「保存してあった作品名が、どうやって入力欄に入るのか」だけを追ってみましょう。コードを全部、上から読む必要はありません。リンクでファイルを開き、Macなら **⌘＋F** で関数名を検索すると、その処理に移動できます。

- **ブラウザ**は入力欄やボタンを表示します。JavaScriptがクリックや文字入力を受け取ります。
- **サーバー**ではPHPが動きます。ブラウザから届いた値を確認し、データベース（DB）に読み書きを依頼します。
- **DB**は、ページを閉じた後も作品名やカットを残す場所です。表を「テーブル」、横に並んだ1件分のデータを「行」、作品名や秒数などの項目を「列」と呼びます。

## 1. 作品名を画面に表示する

### まずは読むだけで試す

[project.php](../public/project.php) で `loadProject` を探してください。次のSQLが出てきます。

```sql
SELECT title, revision FROM storyboard_projects WHERE id = 1
```

次の例で、このSQLを実行したら **どの行の、どの列が返るか** を予想してみてください。実際のDBを変更する必要はありません。

| id | title | revision |
|---|---|---|
| 1 | 海辺の朝 | 3 |
| 2 | 夜の街 | 5 |

<details>
<summary>答えと読み方</summary>

返るのは1行目の「海辺の朝」と「3」です。

- `FROM storyboard_projects` で、どの表を見るかを決めます。
- `WHERE id = 1` で、条件に合う行を選びます。
- `SELECT title, revision` で、返す列を決めます。`id` は行を探すために使いましたが、返す列に含めていません。

実際のアプリが使う作品はID 1の1件です。2行目は読み方を練習するための例です。

</details>

### PHPが結果を受け取る

[index.php](../public/index.php) の冒頭で次の2行を探します。

```php
$db = connectDb();
$project = loadProject($db);
```

1. [common.php](../public/common.php) の `connectDb()` がDBにつなぎます。`$db` に入るのは、PHPからDBに命令を送るための道具（PDOオブジェクト）です。
2. `loadProject($db)` はその道具を受け取り、`query()` で先ほどのSQLを実行します。`fetch()` は結果を1行取り出します。
3. `$project` には、列名を使って値を取り出せる「連想配列」が入ります。上の例では `$project['title']` が「海辺の朝」、`$project['revision']` が3です。
4. 同じ `index.php` で `id="project-title"` を探します。`value` が入力欄の初期値です。`htmlspecialchars()` を通すと、作品名に含まれる引用符などを文字として表示できます。

## 2. カットの一覧は何が違う？

作品名は1件でした。カットは0〜50件あるので、[cuts.php](../public/cuts.php) の `listCuts()` は `fetchAll()` で該当する行をまとめて受け取ります。`ORDER BY id` はIDの小さい順に並べる指定です。

例えば `still IS NOT NULL AS still` は「開始画像が入っているか」を調べ、その結果に `still` という名前を付けます。画像があれば1、なければ0です。画像そのものは後で [image.php](../public/image.php) から読み込みます。

1. `index.php` は一覧を `json_encode()` でJavaScriptが読める文字列にして、HTMLの `data-cuts` に入れます。
2. [editor.js](../public/js/editor.js) で `JSON.parse` を探します。文字列を一覧に戻し、`forEach` で1件ずつ `appendRow` に渡しています。
3. [cut-editor.js](../public/js/cut-editor.js) の `createCutEditor()` は、`index.php` の `<template id="row">` を1行分のひな型として複製し、入力欄を埋めます。

**確認してみよう**　ページを更新しただけで空のカットが増えるでしょうか。ここまでで実行したSQLは読み取り用の `SELECT` です。新しく登録するのは次の操作です。

## 3. 「＋ カット追加」を1回押す

同じ `addCut` という名前がJavaScriptとPHPの両方に出てきます。ブラウザからサーバーへ依頼するところと、実際にDBへ登録するところを順に追いましょう。

| 順番 | ファイルで探す文字 | 何が起きるか |
|---|---|---|
| 1 | [editor.js](../public/js/editor.js) の `addButton.onclick` | クリックを受け取ります。追加の処理中や上限に達したときは、ここで止まります。 |
| 2 | [storage.js](../public/js/storage.js) の `addCut` | `action` に `add` を入れて、`fetch` で `save.php` へ送ります。 |
| 3 | [save.php](../public/save.php) の `$action === 'add'` | 送信方法と、編集画面を開いたときの確認用の値を照合した後、追加処理を呼びます。 |
| 4 | [cuts.php](../public/cuts.php) の `INSERT INTO` | 50件未満なら空の行を1件登録し、DBが新しく付けたIDを取得します。 |
| 5 | `editor.js` の `appendRow(data)` | PHPから返ったIDと版番号を使い、一覧表示と同じ方法で1行だけ追加します。 |

上限の数字は [common.php](../public/common.php) の `MAX_CUTS` で決めています。`index.php` がボタンの `data-limit` に書き、JavaScriptが `dataset.limit` で読みます。件数表示を消しても、この値は残ります。50件でボタンは無効になり、1件削除するとまた押せます。

## 4. 「内容」に「海辺を歩く」と入力する

入力した文章は画面にすぐ見えます。DBに届くまでには次の処理があります。

1. `cut-editor.js` の `changed()` が入力に気付き、[autosave.js](../public/js/autosave.js) の `schedule()` が保存を予約します。
2. 入力が止まって0.5秒経つか、欄を離れると `flush()` が保存を始めます。入力が続く間も3秒ごとに送ります。
3. `storage.js` の `saveCut()` が秒数と文章にIDと版番号を付けます。`save.php` で値を確認してから、`cuts.php` の `updateCut()` が登録済みの行を書き換えます。

### SQLの「?」には何が入る？

`updateCut()` のSQLに `changeCut()` が条件を付けます。読みやすく改行すると、次の形です。

```sql
UPDATE storyboard_cuts
SET seconds=?, description=?, prompt=?, materials=?, revision=revision+1
WHERE id=? AND revision=?
```

`prepare()` でSQLの形を用意し、`execute()` で値を左から順番に渡します。このようにSQLと入力値を分けて渡すことで、文章中の記号もデータとして扱えます。

| ? の順番 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| 項目 | 秒数 | 内容 | プロンプト | 素材メモ | ID | 版番号 |
| 例 | 9 | 海辺を歩く | 朝の海 | 人物A | 12 | 3 |

ID 12の行がまだ版3なら、保存後は版4です。別のタブですでに版4になっていたら、条件に合う行がないので更新されません。このときは入力を控えてから再読み込みしてください。

作品名も同じタイマーを使います。送信先は `save.php` の `title` の分岐で、[project.php](../public/project.php) の `updateProjectTitle()` が作品名だけを更新します。

## 5. 画像・動画と進捗を確認する

- **画像**は [image.js](../public/js/image.js) が選択を受け付け、[upload.php](../public/upload.php) が形式と大きさを確認してJPEGに変換します。「終了フレーム不要」はチェックの状態だけを保存し、登録済みの画像を消しません。
- **動画**は [video.js](../public/js/video.js) が長さを読み、`storage.js` がブラウザ内に保存します。秒数は手入力と同じ流れでDBに送られます。ブラウザを替えると、秒数が残っていても動画は表示されません。
- **進捗**は [progress.js](../public/js/progress.js) で計算します。秒数が入った行では、開始画像と終了画像で50%、動画で50%です。終了不要なら開始画像だけで画像分の50%になります。構図は加算せず、秒数が空の行は計算から外します。

9秒と11秒のカットがあり、9秒のカットだけに開始画像と「不要」のチェックがあるとします。完成分は9秒の半分で4.5秒。全体は20秒なので、4.5 ÷ 20 × 100 ＝ **22.5%** です。同じカットに動画を入れ、秒数を9秒にそろえると **45%** です。

## 6. データを消さずに削除処理を読む

実際にゴミ箱を押す必要はありません。`cut-editor.js` の `confirm(` を探すと、キャンセル時に処理を終える `return` があります。承認した場合は未送信の入力を先に送り、`save.php` から `cuts.php` の `deleteCut()` を呼びます。`DELETE` が成功した後で、このブラウザの動画と画面の行を取り除きます。

ファイルの分け方は[設計の説明](architecture.md)にまとめています。Node.jsが使える場合は、課題フォルダで次のコマンドを実行すると、DBに接続せずに進捗と自動保存をテストできます。

```sh
node --test tests/*.test.mjs
```
