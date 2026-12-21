import {loadMovie, saveMovie, removeMovie} from './storage.js';

// 拡張子だけで判断せず、このブラウザで映像を読み込めるか確かめます。
async function inspectMovie(file) {
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) return null;
    const test = document.createElement('video');
    const url = URL.createObjectURL(file);
    try {
        return await new Promise(resolve => {
            // 映像が読めないときは登録を中止し、長さだけ不明なら手入力できるようにします。
            let playable = false;
            const timer = setTimeout(finish, 15000);
            function finish() {
                clearTimeout(timer);
                resolve(playable ? {duration: test.duration} : null);
            }
            test.onerror = finish;
            test.onloadeddata = () => {
                playable = test.videoWidth > 0;
                if (!playable || Number.isFinite(test.duration)) {
                    finish();
                    return;
                }
                // 録画したWebMなどで長さが未確定の場合は、末尾へ移動して再確認します。
                test.ondurationchange = () => {
                    if (Number.isFinite(test.duration)) finish();
                };
                test.onseeked = finish;
                test.currentTime = Number.MAX_SAFE_INTEGER;
            };
            test.muted = true;
            test.preload = 'auto';
            test.src = url;
        });
    } finally {
        test.removeAttribute('src');
        test.load();
        URL.revokeObjectURL(url);
    }
}

// 動画の選択と表示を担当します。秒数の編集・保存は入力欄側に任せます。
export function setupMovie(row, cut, status, fields, onMovieChange) {
    const deleteButton = row.querySelector('.delete');
    const box = row.querySelector('.movie');
    const choose = box.querySelector('.choose');
    const input = box.querySelector('input');
    const video = box.querySelector('video');
    const tools = box.querySelector('.tools');
    const remove = tools.querySelector('button');
    const link = tools.querySelector('a');
    const note = box.querySelector('small');
    choose.title = '動画はこのブラウザに保存し、再生時間を秒数欄に上書きして共有します';
    let url;

    // 再生・ダウンロード用の一時URLは、動画を外すときに解放します。
    function show(file) {
        if (url) {
            video.pause();
            video.removeAttribute('src');
            video.load();
            link.removeAttribute('href');
            URL.revokeObjectURL(url);
            url = null;
        }
        cut.movie = Boolean(file);
        choose.hidden = cut.movie;
        tools.hidden = video.hidden = !file;
        if (file) {
            url = URL.createObjectURL(file);
            link.href = video.src = url;
            link.download = file.name;
            video.title = file.name;
        }
        // ブラウザからの復元や動画の追加・削除が終わった時点で進捗を計算し直します。
        onMovieChange();
    }

    function setBusy(busy) {
        choose.disabled = remove.disabled = deleteButton.disabled = busy;
    }

    function showError(error) {
        note.classList.add('problem');
        note.textContent = error.name === 'QuotaExceededError'
            ? '空き容量が不足しています。短い動画を選んでください。'
            : '動画を扱えませんでした。ブラウザの保存設定を確認してください。';
    }

    async function restore() {
        // 再読み込み時は以前の動画を表示するだけで、手動で調整した秒数は保持します。
        setBusy(true);
        try {
            show(await loadMovie(cut.id));
        } catch (error) {
            showError(error);
        } finally {
            setBusy(false);
        }
    }

    async function update(file) {
        const editVersion = fields.secondsVersion();
        let saved = false;
        setBusy(true);
        note.classList.remove('problem');
        note.textContent = 'このブラウザに保存中…';
        status.begin();
        try {
            if (file) {
                const movie = await inspectMovie(file);
                if (!movie) {
                    note.classList.add('problem');
                    note.textContent = '再生可能なMP4・WebM・MOVを選んでください。';
                    return;
                }
                // 端末に保存できた場合だけ、秒数を共有データに反映します。
                await saveMovie(cut.id, file);
                show(file);
                note.textContent = fields.applyDuration(movie.duration, editVersion);
            } else {
                await removeMovie(cut.id);
                show(null);
                note.textContent = '';
            }
            saved = true;
        } catch (error) {
            showError(error);
        } finally {
            setBusy(false);
            status.end(saved);
        }
    }

    choose.onclick = () => input.click();
    input.onchange = () => {
        const file = input.files[0];
        input.value = '';
        if (file) update(file);
    };
    remove.onclick = () => {
        if (confirm('このブラウザに保存した動画を外しますか？ 元のファイルは残ります。')) {
            update(null);
        }
    };
    restore();
    // カットを削除したときも、この端末にあるコピーを片付けます。
    return async function clearMovie() {
        show(null);
        try {
            await removeMovie(cut.id);
        } catch {
            alert('カットは削除されましたが、このブラウザの動画を削除できませんでした。');
        }
    };
}
