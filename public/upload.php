<?php
// ファイル名や拡張子を信用せず、一時ファイルの中身を調べます。
function uploadedJpeg(): string
{
    $file = $_FILES['photo'] ?? [];
    if (($file['error'] ?? null) !== UPLOAD_ERR_OK || $file['size'] > 8 * 1024 * 1024
        || !is_uploaded_file($file['tmp_name'])) {
        fail(422, '8MB以内の画像を選んでください。');
    }
    $path = $file['tmp_name'];
    $info = @getimagesize($path);
    if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true)
        || $info[0] * $info[1] > 16000000 || max($info[0], $info[1]) > 10000) {
        fail(422, '1600万画素以内のJPEGまたはPNGを選んでください。');
    }
    $source = @imagecreatefromstring(file_get_contents($path));
    if (!$source) {
        fail(422, '画像を読み取れませんでした。');
    }

    // 長辺を最大1920pxに縮小し、透明部分は白にして撮影情報を含まないJPEGにします。
    [$width, $height] = $info;
    $scale = min(1, 1920 / max($width, $height));
    $w = max(1, (int)round($width * $scale));
    $h = max(1, (int)round($height * $scale));
    $canvas = imagecreatetruecolor($w, $h);
    imagefill($canvas, 0, 0, imagecolorallocate($canvas, 255, 255, 255));
    imagecopyresampled($canvas, $source, 0, 0, 0, 0, $w, $h, $width, $height);

    // ローカルDBが1回で受け取れる量に合わせ、必要な場合だけ品質を下げます。
    foreach ([90, 78, 60, 40] as $quality) {
        ob_start();
        imagejpeg($canvas, null, $quality);
        $bytes = ob_get_clean();
        if ($bytes && strlen($bytes) < 950000) {
            return $bytes;
        }
    }
    fail(422, '画像をさらに縮小してから登録してください。');
}
