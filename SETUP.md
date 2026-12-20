# 絵コンテ進捗表の準備

PHP 8.1以上とpdo_mysql、mbstring、GD（JPEG・PNG対応）、MySQLまたはMariaDBを使います。

1. phpMyAdminで課題用DBを作成し、対象DBを選択して `schema.sql` を初回だけインポートします。空のカットが1件入ります。
2. Webから読めない場所に `private/db.php` を作り、次のダミー値を置き換えます。可能ならアプリ用DBユーザーの権限を対象テーブルのSELECT、INSERT、UPDATE、DELETEに絞ります。

```php
<?php
return [
    'host' => 'DB_HOST',
    'database' => 'DB_NAME',
    'user' => 'DB_USER',
    'password' => 'DB_PASSWORD',
];
```

3. Webで配信するのは `public/` の中身だけです。ローカルでは `public/` と `private/` を同じ階層に置きます。さくらでは接続設定を必ず公開ルートの外に置き、`public/common.php` の `connectDb()` にある読み込み先を実際の配置に合わせます。例えば `www/gs_php02/` と `private/gs_php02/db.php` なら `dirname(__DIR__, 2) . '/private/gs_php02/db.php'` です。
4. 提出前に公開範囲を確認します。ログイン機能はなく、URLにアクセスできる人は画像を取得し、全カットを編集・削除できます。必要に応じて配信フォルダ全体にサーバーのアクセス制限を設定してください。提出用には公開可能な素材だけを使い、暗号化された転送方法とHTTPSを利用します。
5. 配信先で2カットに9秒と11秒を入力し、9秒の静止画だけを登録します。再読み込み後も45%であること、構図だけでは進捗が変わらないこと、削除確認でキャンセルできることを確認します。

画像は1枚8MB、1600万画素、長辺10000pxまでのPNG・JPEGが対象です。サーバーのPHP設定によっては上限が下がります。長辺最大1920pxのJPEGに変換し、透明部分を白にしてDBに保存します。元画像は手元に残してください。秒数は0.01〜99999.99秒、未入力は合計に含みません。
