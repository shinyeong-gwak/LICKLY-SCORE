// SPDX-License-Identifier: MPL-2.0

const {test} = require("node:test");
const assert = require("node:assert/strict");
const engine = require("..");

test("Obsidian sheet and LickGo saved model produce identical MusicXML", () => {
    const lick = {key: "Eb", time: "4/4", grid: 8, chords: "| Fh7 Bb7 | EbM7 |",
        melody: "| Ab3 Bb3 Eb4 Gb4 | Gb4-Bb4 Ab4 |", melodyRhythm: "| 8 12 *3 | 2 2 |",
        voicing: "| C3-Eb3 | Bb2-D3 |", voicingRhythm: "| 1 | 1 |"};
    const source = engine.parseSheet("key: Eb\ntime: 4/4\n" +
        "chords\n---\n" + lick.chords + "\nmelody\n---\n" + lick.melody +
        "\nmelody_rhythm\n---\n" + lick.melodyRhythm +
        "\nvoicing\n---\n" + lick.voicing + "\nvoicing_rhythm\n---\n" + lick.voicingRhythm);
    assert.equal(engine.toMusicXml(source), engine.lickToMusicXml(lick));
    assert.equal(engine.lickToMusicXml(lick), engine.lickToMusicXml({
        ...lick, melody: undefined, melodyRhythm: undefined, voicing: undefined, voicingRhythm: undefined,
        rh: lick.melody, rh_r: lick.melodyRhythm, lh: lick.voicing, lh_r: lick.voicingRhythm,
    }));
});

test("newline bar boundaries collapse while explicit empty bars remain", () => {
    assert.deepEqual(engine.splitBars("| C |\r\n  | D |"), ["C", "D"]);
    assert.deepEqual(engine.splitBars("| C || D |"), ["C", "", "D"]);
});

test("all supported meters and tempo remain available", () => {
    for (const time of ["3/4","4/4","6/8","5/4","7/4","9/4","7/8","9/8"]) {
        const source = engine.parseSheet("Tempo: 96 Time: " + time + "\nmelody\n---\n| C4 |");
        const xml = engine.toMusicXml(source);
        assert.ok(xml.includes("<per-minute>96</per-minute>"));
        assert.ok(xml.includes("<beats>" + time.split("/")[0] + "</beats>"));
    }
});

test("ties, written accidentals and invalid ties survive extraction", () => {
    const xml = engine.lickToMusicXml({chords: "| C7 |", melody: "| G#4 G#4 |", melodyRhythm: "| 2~ 2 |"});
    assert.ok(xml.includes('<tie type="start"/>'));
    assert.ok(xml.includes('<tie type="stop"/>'));
    assert.ok(xml.includes("<step>G</step><alter>1</alter>"));
    assert.throws(() => engine.lickToMusicXml({melody: "| C4 D4 |", melodyRhythm: "| 2~ 2 |"}), /붙임줄/);
});

test("quarter and eighth triplets export exact MusicXML durations", () => {
    for (const [rhythm, type, ticks, count] of [[6, "quarter", 6720, 6], [12, "eighth", 3360, 12]]) {
        const xml = engine.lickToMusicXml({
            melody: "| " + Array(count).fill("C4").join(" ") + " |",
            melodyRhythm: "| " + rhythm + " *" + count + " |",
        });
        assert.equal((xml.match(new RegExp("<duration>" + ticks + "</duration>", "g")) || []).length, count);
        assert.equal((xml.match(new RegExp("<type>" + type + "</type>", "g")) || []).length, count);
        assert.equal((xml.match(/<actual-notes>3<\/actual-notes>/g) || []).length, count);
        assert.equal((xml.match(/<tuplet type="start"/g) || []).length, count / 3);
    }
});

test("separated eighth triplets have separate explicit beams", () => {
    const xml = engine.lickToMusicXml({
        melody: "| C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 |",
        melodyRhythm: "| 12 *3 8 *4 12 *3 |",
    });
    const marks = [...xml.matchAll(/<beam number="1">(.*?)<\/beam>/g)].map(match => match[1]);
    assert.deepEqual(marks, ["begin", "continue", "end", "begin", "continue", "end"]);
});

test("written sheets round-trip through ESM and CommonJS", async () => {
    const {writeSheet} = await import("@lickgo/score-engine");
    const lick = {name: "연습 & 1", tempo: 110, key: "Dm",
        chords: "| Dm7 ||\n| A7 |", rh: "| D4 ! ||\n| E4 |", rh_r: "| 2 2 ||\n| 1 |",
        lh: "| D3-F3 |", lh_r: "| 1 |"};
    const source = engine.fromLick(lick);
    const parsed = engine.parseSheet(writeSheet(source));
    assert.deepEqual(parsed, source);
    assert.equal(engine.toMusicXml(parsed), engine.lickToMusicXml(lick));
});

test("empty input and ambiguous headers", () => {
    const empty = engine.parseSheet("");
    assert.equal(engine.toMusicXml(engine.parseSheet(engine.writeSheet(empty))), null);
    assert.throws(() => engine.writeSheet({...empty, name: "song\nkey: G"}));
    assert.throws(() => engine.parseSheet("melody\n---\nC4\nmelody\n---\nD4"), /중복/);
});

test("keyboard composes chord, note and rhythm tokens", () => {
    const {insertKey} = require("@lickgo/score-engine/keyboard");
    const type = (field, ...keys) => keys.reduce((s, k) => s + insertKey(field, s, k, ""), "");
    assert.equal(type("chords", "|", "D", "m", "7", "G", "7", "/", "B", "|"), "| Dm7 G7/B |");
    assert.equal(type("melody", "C", "4", "-", "Eb", "4", "!", "G", "4"), "C4-Eb4 ! G4");
    assert.equal(type("voicing_rhythm", "!", "4", "12", "*3", "2", "~"), "!4 12 *3 2~");
});
