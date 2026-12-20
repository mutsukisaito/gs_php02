const list = document.querySelector('#cuts');
const addButton = document.querySelector('#add');
const statusLabel = document.querySelector('#status');
const token = document.querySelector('meta[name=csrf]').content;
let pending = 0;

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
        const complete = time > 0 && !row.querySelector('.still img').hidden;
        row.querySelector('.done').classList.toggle('complete', complete);
        total += time;
        if (complete) finished += time;
    });
    const percent = total ? Math.round(finished / total * 100) : 0;
    document.querySelector('#percent').textContent = percent;
    document.querySelector('progress').value = percent;
    document.querySelector('#duration').textContent = finished / 100 + '秒 / ' + total / 100 + '秒';
}

function refreshStatus() {
    const problem = !!list.querySelector('.error:not(:empty)');
    statusLabel.classList.toggle('problem', problem);
    statusLabel.textContent = problem ? '未保存の変更があります' :
        pending ? '保存中…' : '自動保存済み';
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

    // 同じ行の保存は送信順に処理し、直前の保存で受け取った版番号を次に渡します。
    function save(group, fields, onSuccess = () => {}) {
        pending++;
        refreshStatus();
        queue = queue.then(async () => {
            try {
                const result = await send({...fields, id: cut.id, revision: cut.revision});
                cut.revision = result.revision;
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
            // 連続入力中は待ち、手が止まったときか欄を離れたときに保存します。
            if (!timer) pending++;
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

    row.querySelector('.delete').onclick = async () => {
        const number = row.querySelector('.number').textContent;
        if (!confirm('カット' + number + 'の画像と文章をすべて削除します。元に戻せません。削除しますか？')) return;
        saveText();
        row.inert = true;
        await save('delete', {action:'delete'}, () => {
            row.remove();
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
addButton.onclick = async () => {
    addButton.disabled = true;
    pending++;
    refreshStatus();
    try {
        const row = renderCut(await send({action:'add'}));
        refreshProgress();
        row.scrollIntoView({block:'center'});
    } catch (error) {
        alert('カットを追加できませんでした。' + error.message);
    } finally {
        pending--;
        refreshStatus();
        addButton.disabled = false;
    }
};
window.addEventListener('beforeunload', event => {
    if (pending || list.querySelector('.error:not(:empty)')) {
        event.preventDefault();
        event.returnValue = true;
    }
});
