// 動画のコピーは、このサイト用のブラウザ内データベースに保存します。
// 表示順が変わっても同じカットを参照できるように、MySQLのidをキーにします。
let movieDatabase;
function openMovies() {
    if (!movieDatabase) {
        movieDatabase = new Promise((resolve, reject) => {
            const request = indexedDB.open('gs_php02_movies', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('movies');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
    return movieDatabase;
}

// 書き込みが最後まで完了してから画面を切り替えます。容量不足などで失敗すると元の状態が残ります。
async function accessMovie(id, action, file) {
    const db = await openMovies();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('movies', action === 'read' ? 'readonly' : 'readwrite');
        const store = transaction.objectStore('movies');
        let request;
        if (action === 'read') request = store.get(id);
        if (action === 'save') request = store.put(file, id);
        if (action === 'delete') request = store.delete(id);
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error);
    });
}

// 拡張子だけで判断せず、このブラウザで映像を読み込めるか確かめます。
async function checkMovie(file) {
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) return false;
    const test = document.createElement('video');
    const url = URL.createObjectURL(file);
    try {
        return await new Promise(resolve => {
            const timer = setTimeout(() => resolve(false), 15000);
            test.onloadeddata = test.onerror = () => {
                clearTimeout(timer);
                resolve(!test.error && test.videoWidth > 0);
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

function setupMovie(row, cutId, deleteButton) {
    const id = Number(cutId);
    const box = row.querySelector('.movie');
    const choose = box.querySelector('.choose');
    const input = box.querySelector('input');
    const video = box.querySelector('video');
    const tools = box.querySelector('.tools');
    const remove = tools.querySelector('button');
    const link = tools.querySelector('a');
    const note = box.querySelector('small');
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
        choose.hidden = !!file;
        tools.hidden = video.hidden = !file;
        if (file) {
            url = URL.createObjectURL(file);
            link.href = video.src = url;
            link.download = file.name;
            video.title = file.name;
        }
        // ブラウザからの復元や動画の追加・削除が終わった時点で進捗を計算し直します。
        refreshProgress();
    }

    async function update(action, file) {
        const editing = action !== 'read';
        choose.disabled = remove.disabled = deleteButton.disabled = true;
        note.classList.remove('problem');
        note.textContent = editing ? 'このブラウザに保存中…' : '';
        if (editing) {
            pending++;
            refreshStatus();
        }
        try {
            if (file && !await checkMovie(file)) {
                note.classList.add('problem');
                note.textContent = '再生可能なMP4・WebM・MOVを選んでください。';
                return;
            }
            const result = await accessMovie(id, action, file);
            show(editing ? file : result);
            note.textContent = '';
            if (editing) recordSave();
        } catch (error) {
            note.classList.add('problem');
            note.textContent = error.name === 'QuotaExceededError'
                ? '空き容量が不足しています。短い動画を選んでください。'
                : '動画を扱えませんでした。ブラウザの保存設定を確認してください。';
        } finally {
            choose.disabled = remove.disabled = deleteButton.disabled = false;
            if (editing) {
                pending--;
                refreshStatus();
            }
        }
    }

    choose.onclick = () => input.click();
    input.onchange = () => {
        const file = input.files[0];
        input.value = '';
        if (file) update('save', file);
    };
    remove.onclick = () => {
        if (confirm('このブラウザに保存した動画を外しますか？ 元のファイルは残ります。')) {
            update('delete');
        }
    };
    update('read');
    return async () => {
        if (!url) return;
        show(null);
        try {
            await accessMovie(id, 'delete');
        } catch {
            alert('カットは削除されましたが、このブラウザの動画を削除できませんでした。');
        }
    };
}
