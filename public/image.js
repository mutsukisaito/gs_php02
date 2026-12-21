import {imageUrl} from './storage.js';

// 構図と静止画には同じ部品を使い、保存先の列だけを切り替えます。
export function bindImageField(box, cut, kind, label, saver, refreshProgress) {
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
        cut[kind] = exists;
        tools.hidden = img.hidden = !exists;
        choose.hidden = exists;
        if (exists) {
            img.src = link.href = imageUrl(cut, kind);
        } else {
            img.removeAttribute('src');
        }
        if (update) refreshProgress();
    }
    show(cut[kind], false);
    choose.onclick = () => file.click();
    file.onchange = async () => {
        const photo = file.files[0];
        if (!photo) return;
        file.value = '';
        choose.disabled = true;
        const saved = await saver.save(kind, {action: 'upload', kind, photo});
        if (saved) show(true);
        choose.disabled = false;
    };
    remove.onclick = async () => {
        if (!confirm(label + 'の画像を削除しますか？')) return;
        remove.disabled = true;
        const saved = await saver.save(kind, {action: 'remove', kind});
        if (saved) show(false);
        remove.disabled = false;
    };
}
