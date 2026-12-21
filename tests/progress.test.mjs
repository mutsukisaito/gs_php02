// 課題フォルダで node --test tests/progress.test.mjs を実行します。DBへの接続は不要です。
import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateProgress} from '../public/js/progress.js';

test('カットが空、または秒数が未入力なら進捗は0%', () => {
    assert.equal(calculateProgress([]).percent, 0);
    const result = calculateProgress([{seconds: null, still: true, end_frame: true, movie: true}]);
    assert.equal(result.totalSeconds, 0);
    assert.deepEqual(result.percentages, [0]);
});

test('構図は加算せず、両フレームと動画はそれぞれ50%ずつ加算する', () => {
    const result = calculateProgress([
        {seconds: 2, composition: true},
        {seconds: 2, still: true, end_frame: true},
        {seconds: 2, movie: true},
        {seconds: 2, still: true, end_frame: true, movie: true},
    ]);
    assert.deepEqual(result.percentages, [0, 50, 50, 100]);
    assert.equal(result.percent, 50);
});

test('9秒と11秒のうち、9秒の両フレームだけなら22.5%、動画もあれば45%', () => {
    const cuts = [{seconds: 9, still: true, end_frame: true}, {seconds: 11}];
    assert.equal(calculateProgress(cuts).percent, 22.5);
    cuts[0].movie = true;
    assert.equal(calculateProgress(cuts).percent, 45);
});

test('0.01秒の半分は丸めず、全体の割合だけを小数第1位に丸める', () => {
    const result = calculateProgress([{seconds: 0.01, movie: true}, {seconds: 0.02}]);
    assert.equal(result.finishedSeconds, 0.005);
    assert.equal(result.totalSeconds, 0.03);
    assert.equal(result.percent, 16.7);
});

test('終了不要でも開始は必須。動画の50%はフレームとは独立して加算する', () => {
    const cuts = [
        {still: true}, {end_frame: true}, {end_optional: true},
        {still: true, end_optional: true}, {still: true, end_frame: true, end_optional: true},
        {still: true, movie: true}, {still: true, end_optional: true, movie: true},
    ];
    const result = calculateProgress(cuts.map(cut => ({seconds: 1, ...cut})));
    assert.deepEqual(result.percentages, [0, 0, 0, 50, 50, 50, 100]);
});

test('終了不要の切り替えで全体の秒数加重の進捗も戻る', () => {
    const cuts = [{seconds: 9, still: true}, {seconds: 11}];
    for (const optional of [true, false]) {
        cuts[0].end_optional = optional;
        assert.equal(calculateProgress(cuts).percent, optional ? 22.5 : 0);
    }
});
