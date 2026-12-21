<?php
// 画面と保存処理の両方で、同じカット数の上限を使います。
const MAX_CUTS = 20;

// 接続エラーなどの詳細やサーバー内のパスをブラウザに表示しません。
ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; media-src blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");

function fail(int $status, string $message): never
{
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    exit($message);
}

set_exception_handler(function (Throwable $error) {
    error_log('絵コンテ: ' . get_class($error) . ' ' . $error->getCode());
    fail(500, 'データを処理できませんでした。サーバーの設定を確認してください。');
});

// ブラウザから送られた値は使わず、このファイルの置き場所で設定を選びます。
function connectDb(): PDO
{
    if (basename(__DIR__) === 'public') {
        // XAMPPでは、publicと同じ階層のprivateを使います。
        $path = dirname(__DIR__) . '/private/db.php';
    } else {
        // さくらでは www/gs/gs_php02 から3階層上に戻り、wwwの外を読みます。
        $path = dirname(__DIR__, 3) . '/private/gs_php02/db.php';
    }
    if (!is_readable($path)) {
        fail(503, '絵コンテ進捗表は準備中です。');
    }
    $config = require $path;
    $dsn = "mysql:host={$config['host']};dbname={$config['database']};charset=utf8mb4";
    return new PDO($dsn, $config['user'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

// 編集ページを開いたブラウザと保存リクエストを照合するための合言葉です。
function csrfToken(): string
{
    session_name('storyboard_session');
    session_start([
        'cookie_path' => rtrim(dirname($_SERVER['SCRIPT_NAME']), '/') . '/',
        'cookie_httponly' => true,
        'cookie_secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'cookie_samesite' => 'Lax',
        'use_strict_mode' => true,
    ]);
    $_SESSION['token'] ??= bin2hex(random_bytes(32));
    session_write_close();
    return $_SESSION['token'];
}

// SQLの列名には、決めておいた3種類しか使えないようにします。
function imageColumn(mixed $name): string
{
    if (!in_array($name, ['composition', 'still', 'end_frame'], true)) {
        fail(400, '画像の種類が不正です。');
    }
    return $name;
}
