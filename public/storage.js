// 保存先を変更するときの入口です。PHPへは画像と入力値を送り、動画は端末内で扱います。
const token = document.querySelector('meta[name=csrf]').content;

async function send(fields) {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.append(key, value);
    const response = await fetch('save.php', {
        method: 'POST', headers: {'X-CSRF-Token': token}, body: data
    });
    if (!response.ok) {
        const message = await response.text();
        throw new Error(message.length < 150 ? message : '保存できませんでした。');
    }
    return response.json();
}

// 作品名には作品自身の版番号だけを付けます。
export function saveProject(project, changes) {
    return send({...changes, revision: project.revision});
}

// 新規追加はまだカットのIDがないので単独で送信します。
export function addCut() {
    return send({action: 'add'});
}

// 画面上のデータを丸ごと送らず、今回変更した項目にIDと版番号を付けます。
export function saveCut(cut, changes) {
    return send({...changes, id: cut.id, revision: cut.revision});
}

export function imageUrl(cut, kind) {
    return 'image.php?id=' + cut.id + '&kind=' + kind + '&v=' + cut.revision;
}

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

// 以前保存した動画も開けるように、DB名・保存場所・数値のキーは変えません。
export function loadMovie(id) {
    return accessMovie(id, 'read');
}

export function saveMovie(id, file) {
    return accessMovie(id, 'save', file);
}

export function removeMovie(id) {
    return accessMovie(id, 'delete');
}
