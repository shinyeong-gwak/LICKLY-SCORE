// SPDX-License-Identifier: MPL-2.0

import { fields, parseSheet, type Source } from "./sheet";

/** Serialize in canonical section order, retaining explicit empty bars. */
export function writeSheet(source: Source): string {
    const lines = [`key: ${source.key}`, `time: ${source.time}`, `grid: ${source.grid}`];
    if (source.name) lines.push(`name: ${source.name}`);
    if (source.tempo !== undefined) lines.push(`Tempo: ${source.tempo}`);
    for (const field of fields) {
        if (source[field]) lines.push(field, "---", source[field]);
    }
    const text = lines.join("\n") + "\n";
    // Reject values that inject another header or change meaning on read.
    const parsed = parseSheet(text);
    for (const key of ["key", "time", "grid", "name", "tempo", ...fields] as const) {
        const value = source[key];
        const expected = typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : value;
        if (parsed[key] !== expected) throw new Error(`악보 문법으로 표현할 수 없는 항목: ${key}`);
    }
    return text;
}
