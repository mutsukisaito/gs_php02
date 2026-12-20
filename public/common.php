<?php
// 接続エラーなどの詳細やサーバー内のパスをブラウザに表示しません。
ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");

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

// さくらでは配信フォルダの位置に合わせて、この読み込み先を変更します。
function connectDb(): PDO
{
    $config = require dirname(__DIR__) . '/private/db.php';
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

// SQLの列名には、決めておいた2種類しか使えないようにします。
function imageColumn(mixed $name): string
{
    if (!in_array($name, ['composition', 'still'], true)) {
        fail(400, '画像の種類が不正です。');
    }
    return $name;
}
