// このファイルが編集画面の入口です。各行の中身はcut-editor.jsで作ります。
import {createCutEditor} from './cut-editor.js?v=frames1';
import {createSaveStatus, createAutoSaver} from './autosave.js?v=2';
import {addCut, saveProject} from './storage.js?v=2';
import {calculateProgress, framesReady} from './progress.js?v=frames1';

const list = document.querySelector('#cuts');
const addButton = document.querySelector('#add');
const limit = Number(addButton.dataset.limit);
const status = createSaveStatus(document.querySelector('#status'), document);

// 日本語の変換途中の文字が保存されないよう、確定した値だけを控えます。
const title = document.querySelector('#project-title');
const project = {revision: Number(title.dataset.revision), title: title.value};
const titleSaver = createAutoSaver(project, saveProject, status,
    document.querySelector('#title-error'), () => ({title: project.title}), 'title');

function scheduleTitle() {
    if (project.title === title.value) return;
    project.title = title.value;
    titleSaver.schedule();
}

title.oninput = event => {
    if (!event.isComposing) scheduleTitle();
};
title.oncompositionend = scheduleTitle;
title.onblur = titleSaver.flush;
title.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing && event.keyCode !== 229) title.blur();
};

// DBのIDをキーにして、入力中の値と表示する行を一緒に管理します。
const editors = new Map();
let adding = false;

function refreshAddButton() {
    const count = editors.size;
    addButton.disabled = adding || count >= limit;
    document.querySelector('#count').textContent = count + ' / ' + limit;
    addButton.title = count >= limit ? '上限に達しました。削除すると追加できます。' : '';
}

// 削除で行が詰まっても、DBのIDや端末内の動画のキーは変更しません。
function renumberCuts() {
    let number = 1;
    for (const {row} of editors.values()) {
        row.querySelector('.number').textContent = number;
        row.setAttribute('aria-label', 'カット' + number);
        number++;
    }
}

function renderProgress(result) {
    let index = 0;
    for (const {row, cut} of editors.values()) {
        const percent = result.percentages[index++];
        const badge = row.querySelector('.done');
        badge.querySelector('span').textContent = percent === 50 ? '50%' : '未';
        badge.classList.toggle('complete', percent === 100);
        badge.title = !cut.seconds ? '秒数を入力すると進捗に反映されます' :
            'フレーム ' + (framesReady(cut) ? '50%' : '0%') + ' ＋ 動画 ' + (cut.movie ? '50%' : '0%');
    }
    document.querySelector('#percent').textContent = result.percent;
    document.querySelector('progress').value = result.percent;
    document.querySelector('#duration').textContent = result.finishedSeconds + '秒相当 / ' + result.totalSeconds + '秒';
}

function refreshProgress() {
    const cuts = Array.from(editors.values(), editor => editor.cut);
    renderProgress(calculateProgress(cuts));
}

function refreshRows() {
    renumberCuts();
    refreshAddButton();
    refreshProgress();
}

function removeRow(id) {
    editors.get(id).row.remove();
    editors.delete(id);
    refreshRows();
}

function appendRow(data) {
    const editor = createCutEditor(data, status, refreshProgress, removeRow);
    editors.set(editor.cut.id, editor);
    list.append(editor.row);
    return editor.row;
}

// ① PHPがSELECTした一覧を読み込みます。ここでは新しいレコードは作りません。
JSON.parse(list.dataset.cuts).forEach(appendRow);
refreshRows();

// ② タブを離れるときは0.5秒を待たず、各行に未送信の入力があれば保存します。
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        titleSaver.flush();
        for (const editor of editors.values()) editor.flush();
    }
});

// ③ 追加ボタンが押されたときだけINSERTし、返されたIDで新しい行を表示します。
addButton.onclick = async () => {
    if (adding || editors.size >= limit) return;
    adding = true;
    refreshAddButton();
    status.begin();
    let saved = false;
    try {
        const data = await addCut();
        const row = appendRow(data);
        saved = true;
        refreshRows();
        row.scrollIntoView({block: 'center'});
    } catch (error) {
        alert('カットを追加できませんでした。' + error.message);
    } finally {
        status.end(saved);
        adding = false;
        refreshAddButton();
    }
};
