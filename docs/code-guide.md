# 絵コンテ進捗表のコードの読み方

最初は「カット追加」を1回押したときの動きだけを追うと、ブラウザとPHPの役割をつかみやすくなります。リンクは実際のソースを開きます。

## ファイルの場所

- `public/` 直下にPHPを置きます。画面は `index.php`、保存は `save.php`、登録画像の表示は `image.php` が担当します。
- `public/js/` に画面の操作や自動保存の処理、`public/css/` に見た目の設定を置きます。
- `public/img/` には画面用の [SVGアイコン](../public/img/icons.svg) を置きます。構図や開始・終了フレームの画像はDBに保存します。

## 1. カット追加を押したとき

1. [editor.js](../public/js/editor.js) の `addButton.onclick` が [storage.js](../public/js/storage.js) の `addCut()` を呼びます。
2. `send()` が `action=add` を [save.php](../public/save.php) に送ります。PHPはページを開いたブラウザからの送信かを確認します。
3. [cuts.php](../public/cuts.php) の `addCut()` が件数を確認して、20件未満なら INSERT で空の1行を作ります。DBが付けたIDと、最初の版番号1をブラウザに返します。
4. [editor.js](../public/js/editor.js) の `appendRow()` が [cut-editor.js](../public/js/cut-editor.js) の `createCutEditor()` を呼び、入力欄を組み立てます。画面に表示される「カット3」とDBのIDは別の番号です。

再読み込み時は [index.php](../public/index.php) が `listCuts()` で SELECT した結果から、同じ `appendRow()` を使って表示します。追加や更新は行いません。

## 2. 文章や秒数を入力したとき

[cut-editor.js](../public/js/cut-editor.js) の `changed()` が [autosave.js](../public/js/autosave.js) の `schedule()` に保存を予約します。入力停止から0.5秒後、連続入力中は3秒後、または入力欄やタブを離れたときに `flush()` が値をまとめます。

同じカットで保存が重なる場合、`queue` が前の通信の終了を待ちます。例えば版番号1の行を保存すると2になり、次の変更は2を付けて送信します。SQLの `WHERE id=? AND revision=?` が両方一致したときだけ更新できます。別タブの更新で版が違うときは、入力を控えてから再読み込みしてください。

## 3. 画像と動画の違い

- [image.js](../public/js/image.js) は構図と開始・終了フレームで共通です。画像は [upload.php](../public/upload.php) で確認・縮小し、DBに保存します。表示するときは [image.php](../public/image.php) が1枚ずつ返します。
- [video.js](../public/js/video.js) の `inspectMovie()` が動画を調べ、[storage.js](../public/js/storage.js) の `saveMovie()` がこのブラウザのIndexedDBにコピーを保存します。動画を新しく選んだ場合だけ `applyDuration()` が秒数を反映します。動画ファイルは送信しません。
- 動画を保存した後に通信が失敗すると、動画だけが手元に残る場合があります。画面上の「自動保存済み」と行ごとのエラーを確認してください。

## 4. 進捗の計算を確認するとき

[progress.js](../public/js/progress.js) の `framesReady()` は開始画像（`still`）と、終了画像（`end_frame`）または不要チェック（`end_optional`）の組み合わせを判定します。`calculateProgress()` は秒数と素材の有無を受け取り、計算結果を返します。表示は [editor.js](../public/js/editor.js) の `renderProgress()` が担当します。例えば9秒と11秒の2カットで、9秒の開始・終了フレームだけがあれば、完成分は4.5秒相当で全体の22.5%です。

Node.js 22.24で確認したテストを課題フォルダから実行できます。DBや公開データは変更しません。

```sh
node --test tests/*.test.mjs
```

## 5. 変更する場所の目安

| 変更したいこと | 最初に見る場所 |
| --- | --- |
| 画面の見た目 | [index.php](../public/index.php) のテンプレートと [editor.css](../public/css/editor.css) |
| カット数の上限 | [common.php](../public/common.php) の MAX_CUTS |
| 入力項目の追加 | index.php の name 属性、cut-editor.js の readFields、save.php の validateFields、cuts.php の SELECT と UPDATE、DB定義 |
| 画像や動画の保存先 | storage.js と cuts.php |
| 今後の機能 | [将来構想と設計案](architecture.md) |

## 作品名の自動保存を追う

1. `index.php` が `project.php` の `loadProject` で作品名と版番号を取得します。
2. `editor.js` が変換確定後の文字を控え、`autosave.js` が入力停止から0.5秒後、または欄を離れたときに保存します。入力が続く間も3秒ごとに送ります。
3. `storage.js` が作品名と版番号を `save.php` に送ります。`updateProjectTitle` が同じ版のときだけ更新し、次の保存には新しい版番号を使います。
