// 本物のDBに接続せず、サーバーから返ってくる版番号やエラーを再現します。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCutSaver, createAutoSaver} from '../public/js/autosave.js';

function setup(send) {
    const cut = {id: 5, revision: 1, movie: true};
    const errorBox = {textContent: ''};
    let pending = 0;
    const status = {
        begin() { pending++; },
        end() { pending--; },
    };
    const saver = createCutSaver(cut, send, status, errorBox, () => ({seconds: '9'}));
    return {cut, saver, errorBox, pending: () => pending};
}

test('同じカットでは先の保存が終わった版番号で次の変更を送る', async () => {
    const sent = [];
    const {saver, pending} = setup(async (cut, fields) => {
        sent.push([fields.action, cut.revision]);
        return {revision: cut.revision + 1};
    });
    saver.schedule();
    saver.schedule();
    saver.flush();
    await saver.save('still', {action: 'remove'});
    assert.deepEqual(sent, [['text', 1], ['remove', 2]]);
    assert.equal(pending(), 0);
});

test('競合したら版を進めず、画像が保存できても文章のエラーを残す', async () => {
    const {cut, saver, errorBox, pending} = setup(async (cut, fields) => {
        if (fields.action === 'text') throw new Error('競合しました');
        return {revision: cut.revision + 1};
    });
    assert.equal(await saver.save('text', {action: 'text'}), false);
    assert.equal(cut.revision, 1);
    await saver.save('still', {action: 'upload'});
    assert.match(errorBox.textContent, /動画はこのブラウザに保存済み/);
    assert.match(errorBox.textContent, /競合しました/);
    assert.equal(pending(), 0);
});

test('作品名は最後の入力だけを送り、カットと別の版番号で保存する', async () => {
    const project = {title: '仮', revision: 7};
    const sent = [];
    const send = async (record, fields) => {
        sent.push([record.revision, fields]);
        return {revision: record.revision + 1};
    };
    const status = {begin() {}, end() {}};
    const saver = createAutoSaver(project, send, status, {}, () => ({title: project.title}), 'title');
    saver.schedule();
    project.title = '夜の街';
    saver.schedule();
    saver.flush();
    project.title = '';
    saver.schedule();
    saver.flush();
    // 送信待ちの処理が両方終わってから確認します。
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(sent, [[7, {action: 'title', title: '夜の街'}], [8, {action: 'title', title: ''}]]);
    assert.equal(project.revision, 9);
});
