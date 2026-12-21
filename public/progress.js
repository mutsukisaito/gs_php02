// 既存の静止画（still）が開始フレームです。「不要」は終了側だけを免除します。
export function framesReady(cut) {
    return cut.still && (cut.end_frame || cut.end_optional);
}

// 各カットの秒数と素材の有無から、作品全体の進捗を求めます。
// HTMLや保存先を参照しないので、計算だけを取り出してテストできます。
export function calculateProgress(cuts) {
    let total = 0;
    let finished = 0;
    const percentages = [];

    for (const cut of cuts) {
        // 0.01秒を1単位にして足します。秒数がない行は分母にも分子にも含めません。
        const time = Math.round(cut.seconds * 100);
        let percent = 0;
        if (time > 0) {
            if (framesReady(cut)) percent += 50;
            if (cut.movie) percent += 50;
            total += time;
            finished += time * percent / 100;
        }
        percentages.push(percent);
    }

    // 表示用の秒数に戻し、全体のパーセントだけ小数第1位まで丸めます。
    return {
        percentages,
        totalSeconds: total / 100,
        finishedSeconds: finished / 100,
        percent: total ? Math.round(finished / total * 1000) / 10 : 0,
    };
}
