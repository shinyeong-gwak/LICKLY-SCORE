// SPDX-License-Identifier: MPL-2.0

import { toMusicXml, type Source } from "./sheet";
export { fields, parseSheet, splitBars, toMusicXml, words, type Source } from "./sheet";

export type LickInput = {
    key?: string; time?: string; grid?: number | string; name?: string; tempo?: number;
    chords?: string; melody?: string; melodyRhythm?: string;
    voicing?: string; voicingRhythm?: string;
    rh?: string; rh_r?: string; lh?: string; lh_r?: string;
};

// Accepts both LickGo's saved model and its existing preview API payload.
export function fromLick(input: LickInput): Source {
    return {
        key: input.key || "C", time: input.time || "4/4", grid: Number(input.grid) || 8,
        name: input.name || "", tempo: input.tempo,
        chords: input.chords || "", melody: input.melody ?? input.rh ?? "",
        melody_rhythm: input.melodyRhythm ?? input.rh_r ?? "",
        voicing: input.voicing ?? input.lh ?? "", voicing_rhythm: input.voicingRhythm ?? input.lh_r ?? "",
    };
}

export function lickToMusicXml(input: LickInput) {
    return toMusicXml(fromLick(input));
}

export { writeSheet } from "./writer";
