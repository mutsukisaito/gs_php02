import {createCutSaver} from './autosave.js';
import {saveCut} from './storage.js';
import {bindImageField} from './image.js';
import {setupMovie} from './video.js';

// 秒数・文章の4項目だけを集めます。動画や表示用の情報はサーバーへ送りません。
function readFields(inputs) {
    const values = {};
    for (const input of inputs) {
        if (!input.validity.valid) return null;
        values[input.name] = input.value;
    }
    return values;
}

function bindFields(inputs, cut, saver, refreshProgress) {
    const seconds = inputs.find(input => input.name === 'seconds');
    let secondsVersion = 0;

    // 動画からの自動入力も、利用者が入力したときと同じ順序で処理します。
    function changed(input) {
        if (input === seconds) {
            secondsVersion++;
            cut.seconds = seconds.validity.valid ? Number(seconds.value) : 0;
            refreshProgress();
        }
        saver.schedule();
    }

    for (const input of inputs) {
        // valueを使い、入力されたHTMLも普通の文字として表示します。
        input.value = cut[input.name] ?? '';
        input.oninput = () => changed(input);
        input.onblur = saver.flush;
    }

    function applyDuration(duration, previousVersion) {
        // 読み込み中に秒数を変更した人の入力を優先します。
        if (secondsVersion !== previousVersion || seconds.validity.badInput) return '';
        const rounded = Math.round(duration * 100) / 100;
        if (!Number.isFinite(rounded) || rounded < 0.01 || rounded > 99999.99) {
            return '秒数を自動入力できませんでした。手動で入力してください。';
        }
        if (Number(seconds.value) !== rounded) {
            seconds.value = String(rounded);
            changed(seconds);
        }
        return '';
    }

    return {applyDuration, secondsVersion: () => secondsVersion};
}

// 画像と同じ保存待ちの列に並べ、版番号の更新が重ならないようにします。
function bindEndOptional(row, cut, saver, refreshProgress) {
    const checkbox = row.querySelector('.optional input');
    checkbox.checked = cut.end_optional;
    checkbox.onchange = async () => {
        checkbox.disabled = true;
        const optional = checkbox.checked;
        const saved = await saver.save('end_optional', {
            action: 'end_optional', end_optional: Number(optional),
        });
        // 保存できなかった場合はチェックを元に戻し、進捗を変えません。
        if (saved) cut.end_optional = optional;
        checkbox.checked = cut.end_optional;
        checkbox.disabled = false;
        refreshProgress();
    };
}

// 1行を組み立てます。追加直後の行も、DBから読み込んだ行も同じ形にそろえます。
export function createCutEditor(data, status, refreshProgress, removeRow) {
    const row = document.querySelector('#row').content.firstElementChild.cloneNode(true);
    const cut = {
        ...data,
        id: Number(data.id),
        seconds: data.seconds ? Number(data.seconds) : null,
        composition: Number(data.composition) === 1,
        still: Number(data.still) === 1,
        end_frame: Number(data.end_frame) === 1,
        end_optional: Number(data.end_optional) === 1,
        movie: false,
    };
    const inputs = Array.from(row.querySelectorAll('[name]'));
    const errorBox = row.querySelector('.error');
    const saver = createCutSaver(cut, saveCut, status, errorBox, () => readFields(inputs));
    const fields = bindFields(inputs, cut, saver, refreshProgress);
    bindImageField(row.querySelector('.composition'), cut, 'composition', '構図', saver, refreshProgress);
    bindImageField(row.querySelector('.still'), cut, 'still', '開始フレーム', saver, refreshProgress);
    bindImageField(row.querySelector('.end-image'), cut, 'end_frame', '終了フレーム', saver, refreshProgress);
    bindEndOptional(row, cut, saver, refreshProgress);
    const clearMovie = setupMovie(row, cut, status, fields, () => {
        saver.renderErrors();
        refreshProgress();
    });

    row.querySelector('.delete').onclick = async () => {
        const number = row.querySelector('.number').textContent;
        if (!confirm('カット' + number + 'の画像・文章と、このブラウザに保存した動画を削除します。元に戻せません。削除しますか？')) return;

        // 先に入力待ちのタイマーを止め、未送信の編集を削除より前に送ります。
        row.inert = true;
        saver.flush();
        if (!await saver.save('delete', {action: 'delete'})) {
            row.inert = false;
            return;
        }
        // 削除が競合した場合はここに来ないので、手元の動画も残ります。
        status.begin();
        await clearMovie();
        removeRow(cut.id);
        status.end();
    };
    return {row, cut, flush: saver.flush};
}
