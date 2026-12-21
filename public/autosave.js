// 画面全体の保存表示を1か所で管理します。複数行を同時に編集することもあります。
export function createSaveStatus(label, root) {
    let pending = 0;
    let savedAt = '';

    function hasErrors() {
        return !!root.querySelector('.error:not(:empty)');
    }

    function refresh() {
        const problem = hasErrors();
        label.classList.toggle('problem', problem);
        if (problem) label.textContent = '未保存の変更があります';
        else if (pending) label.textContent = '保存中…';
        else if (savedAt) label.textContent = '自動保存済み ' + savedAt;
        else label.textContent = '自動保存オン';
    }

    function begin() {
        pending++;
        refresh();
    }

    function end(saved = false) {
        pending--;
        if (saved) savedAt = new Date().toLocaleTimeString('ja-JP', {hour12: false});
        refresh();
    }

    // タイマー待ち、通信中、保存失敗時にページを離れるときだけ警告します。
    window.addEventListener('beforeunload', event => {
        if (pending || hasErrors()) {
            event.preventDefault();
            event.returnValue = true;
        }
    });
    refresh();
    return {begin, end};
}

// 1カットに1つずつ、送信の順番と入力待ちのタイマーを持たせます。
export function createCutSaver(cut, saveChanges, status, errorBox, readFields) {
    return createAutoSaver(cut, saveChanges, status, errorBox, readFields, 'text');
}

// 作品名とカットで同じ保存手順を使い、版番号と送信待ちはそれぞれ別に管理します。
export function createAutoSaver(record, saveChanges, status, errorBox, readFields, action) {
    const errors = new Map();
    let queue = Promise.resolve();
    let timer;
    let deadline;
    let editNumber = 0;

    function report(group, message) {
        // 例えば、画像の登録に失敗した後で文章が保存できても、画像のエラーは残します。
        if (message) errors.set(group, message);
        else errors.delete(group);
        renderErrors();
    }

    function renderErrors() {
        // 動画本体は端末、秒数はサーバーなので、片方だけ失敗する場合があります。
        const localNote = record.movie && errors.has('text')
            ? '動画はこのブラウザに保存済みです。秒数・文章は未保存です。'
            : '';
        errorBox.textContent = localNote + [...errors.values()].join(' ');
    }

    function save(group, changes, version = null) {
        status.begin();
        queue = queue.then(async () => {
            let saved = false;
            try {
                // 直前の保存が終わってから、そのときの版番号で次の変更を送ります。
                const result = await saveChanges(record, changes);
                record.revision = result.revision;
                saved = true;
                // 送信中に入力が変わった場合は、新しい入力のエラーを消しません。
                if (version === null || version === editNumber) report(group, '');
            } catch (error) {
                report(group, error.message);
            } finally {
                status.end(saved);
            }
            return saved;
        });
        return queue;
    }

    // 文章と秒数は同じタイミングで保存します。送信する値はここで確定します。
    function flush() {
        if (!timer) return;
        clearTimeout(timer);
        clearTimeout(deadline);
        timer = null;
        const fields = readFields();
        if (fields) {
            save(action, {action, ...fields}, editNumber);
        } else {
            report('text', '秒数は0.01〜99999.99で入力してください。');
        }
        status.end(); // 入力待ちの1件が終了。通信中の件数はsaveで別に数えます。
    }

    function schedule() {
        editNumber++;
        if (!timer) {
            status.begin();
            deadline = setTimeout(flush, 3000);
        }
        // 入力が続いても上の3秒タイマーは残し、最後の入力からの時間だけ測り直します。
        clearTimeout(timer);
        timer = setTimeout(flush, 500);
    }

    return {save, schedule, flush, renderErrors};
}
