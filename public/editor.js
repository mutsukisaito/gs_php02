const list = document.querySelector('#cuts');
const addButton = document.querySelector('#add');
const statusLabel = document.querySelector('#status');
const token = document.querySelector('meta[name=csrf]').content;
const limit = Number(addButton.dataset.limit);
const waiting = new Set();
let pending = 0;
let adding = false;
let savedAt = '';

// 残り件数は行の削除後にも確認します。DBの連番と画面の行数は異なります。
function refreshAddButton() {
    const count = list.childElementCount;
    addButton.disabled = adding || count >= limit;
    document.querySelector('#count').textContent = count + ' / ' + limit;
    addButton.title = count >= limit ? '上限に達しました。削除すると追加できます。' : '';
}

function recordSave() {
    savedAt = new Date().toLocaleTimeString('ja-JP', {hour12: false});
}

// 秒数は百分の一秒単位の整数で足し、小数の計算で起きるずれを避けます。
function refreshProgress() {
    let total = 0;
    let finished = 0;
    [...list.children].forEach((row, index) => {
        const number = index + 1;
        row.querySelector('.number').textContent = number;
        row.setAttribute('aria-label', 'カット' + number);
        const input = row.querySelector('[name=seconds]');
        const time = input.validity.valid ? Math.round(Number(input.value) * 100) : 0;
        // 秒数が入ったら、静止画とこのブラウザの動画に半分ずつ配分します。
        const hasStill = !row.querySelector('.still img').hidden;
        const hasMovie = !row.querySelector('.movie video').hidden;
        const steps = time > 0 ? Number(hasStill) + Number(hasMovie) : 0;
        const badge = row.querySelector('.done');
        badge.querySelector('span').textContent = steps === 1 ? '50%' : '未';
        badge.classList.toggle('complete', steps === 2);
        badge.title = !time ? '秒数を入力すると進捗に反映されます' :
            '静止画 ' + (hasStill ? '50%' : '0%') + ' ＋ 動画 ' + (hasMovie ? '50%' : '0%');
        total += time;
        finished += time * steps / 2;
    });
    // 全カットの進捗を秒数で重み付けし、最後に小数第1位まで丸めます。
    const percent = total ? Math.round(finished / total * 1000) / 10 : 0;
    document.querySelector('#percent').textContent = percent;
    document.querySelector('progress').value = percent;
    document.querySelector('#duration').textContent = finished / 100 + '秒相当 / ' + total / 100 + '秒';
}

function refreshStatus() {
    const problem = !!list.querySelector('.error:not(:empty)');
    statusLabel.classList.toggle('problem', problem);
    statusLabel.textContent = problem ? '未保存の変更があります' :
        pending ? '保存中…' : savedAt ? '自動保存済み ' + savedAt : '自動保存オン';
}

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

function renderCut(cut) {
    const row = document.querySelector('#row').content.firstElementChild.cloneNode(true);
    const errorBox = row.querySelector('.error');
    const errors = new Map();
    let queue = Promise.resolve();
    let timer;
    let deadline;

    // 同じ行の保存は送信順に処理し、直前の保存で受け取った版番号を次に渡します。
    function save(group, fields, onSuccess = () => {}) {
        pending++;
        refreshStatus();
        queue = queue.then(async () => {
            try {
                const result = await send({...fields, id: cut.id, revision: cut.revision});
                cut.revision = result.revision;
                recordSave();
                errors.delete(group);
                onSuccess();
            } catch (error) {
                errors.set(group, error.message);
            } finally {
                pending--;
                errorBox.textContent = [...errors.values()].join(' ');
                refreshStatus();
            }
        });
        return queue;
    }

    const inputs = row.querySelectorAll('[name]');
    function saveText() {
        if (!timer) return;
        clearTimeout(timer);
        clearTimeout(deadline);
        waiting.delete(saveText);
        timer = null;
        pending--;
        const values = {action: 'text'};
        for (const input of inputs) {
            if (!input.validity.valid) {
                errors.set('text', '秒数は0.01〜99999.99で入力してください。');
                errorBox.textContent = [...errors.values()].join(' ');
                refreshStatus();
                return;
            }
            values[input.name] = input.value;
        }
        save('text', values);
    }

    for (const input of inputs) {
        // valueに代入するので、入力されたHTMLも普通の文字として表示されます。
        input.value = input.name === 'seconds' && cut.seconds ? Number(cut.seconds) : cut[input.name] ?? '';
        input.oninput = () => {
            refreshProgress();
            // 入力が止まれば0.5秒後、入力が続くときも最初の変更から3秒で保存します。
            if (!timer) {
                pending++;
                waiting.add(saveText);
                deadline = setTimeout(saveText, 3000);
            }
            clearTimeout(timer);
            timer = setTimeout(saveText, 500);
            refreshStatus();
        };
        input.onblur = saveText;
    }

    function setupPicture(kind, label) {
        const box = row.querySelector('.' + kind);
        box.append(document.querySelector('#picture').content.cloneNode(true));
        const file = box.querySelector('input');
        const choose = box.querySelector('.choose');
        const img = box.querySelector('img');
        const tools = box.querySelector('.tools');
        const remove = tools.querySelector('button');
        const link = tools.querySelector('a');
        img.alt = label;
        choose.setAttribute('aria-label', label + 'をアップロード');
        remove.setAttribute('aria-label', label + 'を外す');
        link.setAttribute('aria-label', label + 'をダウンロード');

        function show(exists, update = true) {
            tools.hidden = img.hidden = !exists;
            choose.hidden = exists;
            if (exists) {
                img.src = link.href = 'image.php?id=' + cut.id + '&kind=' + kind + '&v=' + cut.revision;
            } else {
                img.removeAttribute('src');
            }
            if (update) refreshProgress();
        }
        show(Number(cut[kind]) === 1, false);
        choose.onclick = () => file.click();
        file.onchange = async () => {
            const photo = file.files[0];
            if (!photo) return;
            file.value = '';
            choose.disabled = true;
            await save(kind, {action:'upload', kind, photo}, () => show(true));
            choose.disabled = false;
        };
        remove.onclick = async () => {
            if (!confirm(label + 'の画像を削除しますか？')) return;
            remove.disabled = true;
            await save(kind, {action:'remove', kind}, () => show(false));
            remove.disabled = false;
        };
    }
    setupPicture('composition', '構図');
    setupPicture('still', '静止画');

    const deleteButton = row.querySelector('.delete');
    const clearMovie = setupMovie(row, cut.id, deleteButton);
    deleteButton.onclick = async () => {
        const number = row.querySelector('.number').textContent;
        if (!confirm('カット' + number + 'の画像・文章と、このブラウザに保存した動画を削除します。元に戻せません。削除しますか？')) return;
        saveText();
        row.inert = true;
        await save('delete', {action:'delete'}, () => {
            // サーバーが削除を受け付けたときだけ端末の動画も片付けます。
            clearMovie();
            row.remove();
            refreshAddButton();
            refreshProgress();
        });
        row.inert = false;
    };
    list.append(row);
    return row;
}

// DBから取得した行と、新しく追加した行には同じ表示処理を使います。
JSON.parse(list.dataset.cuts).forEach(renderCut);
refreshProgress();
refreshStatus();
refreshAddButton();

// タブを切り替えるときも、タイマー待ちの行をすぐに保存します。
document.addEventListener('visibilitychange', () => {
    if (document.hidden) waiting.forEach(saveText => saveText());
});
addButton.onclick = async () => {
    if (adding || list.childElementCount >= limit) return;
    adding = true;
    refreshAddButton();
    pending++;
    refreshStatus();
    try {
        const row = renderCut(await send({action:'add'}));
        recordSave();
        refreshProgress();
        row.scrollIntoView({block:'center'});
    } catch (error) {
        alert('カットを追加できませんでした。' + error.message);
    } finally {
        pending--;
        refreshStatus();
        adding = false;
        refreshAddButton();
    }
};
window.addEventListener('beforeunload', event => {
    if (pending || list.querySelector('.error:not(:empty)')) {
        event.preventDefault();
        event.returnValue = true;
    }
});
