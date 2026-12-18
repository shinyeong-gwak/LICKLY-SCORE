// SPDX-License-Identifier: MPL-2.0

const notes = ["C", "D", "E", "F", "G", "A", "B"];
const flats = ["Db", "Eb", "Gb", "Ab", "Bb", "n"];
const sharps = ["C#", "D#", "F#", "G#", "A#"];
const octaves = ["1", "2", "3", "4", "5", "6", "7", "8"];
const rhythms = ["1", "2", "4", "6", "8", "12", "16", "20", "24"];
const chordKeys = [notes, ["b", "#", "M", "m", "o", "h", "+", "/"], ["6", "7", "9", "11", "13", "sus", "add", "alt"], ["|", "(", ")", "**"]];
const noteKeys = [notes, flats, sharps, octaves, ["-", "!", "~", "|"]];
const rhythmKeys = [rhythms.slice(0, 5), rhythms.slice(5), ["!", "~", "|", "*"], octaves];

import type { Source } from "./sheet";

const labels = {
    chords: "Chord", melody: "Melody", melody_rhythm: "Rhythm",
    voicing: "Voicing", voicing_rhythm: "Left rhythm",
};
export type KeyboardField = keyof typeof labels;

export function insertKey(field: KeyboardField, before: string, key: string, after: string) {
    const rhythm = field.endsWith("_rhythm");
    const startsToken = /^[A-G!|]/.test(key) || (rhythm && /^(\d+|\*\d+)$/.test(key));
    const joined = field === "chords" ? before.endsWith("/") :
        rhythm ? /[!*]$/.test(before) : before.endsWith("-");
    const prefix = startsToken && before && !/\s$/.test(before) && !joined &&
        !(key === "|" && before.endsWith("|")) ? " " : "";
    const suffix = startsToken && after && !/^[\s|]/.test(after) && !joined ? " " : "";
    return prefix + key + suffix;
}

export function mountKeyboard(host: HTMLElement, options: {
    source?: Partial<Source>;
    field?: KeyboardField;
    onChange?: (field: KeyboardField, value: string) => void;
} = {}) {
    const doc = host.ownerDocument;
    const panel = doc.createElement("div");
    const root = panel.attachShadow({mode: "open"});
    root.innerHTML = `<style>
    :host{display:block;color-scheme:light dark;font:14px system-ui;color:CanvasText}
    section{background:Canvas;border:1px solid #8886;padding:12px;border-radius:16px}
    nav,div{display:flex;gap:4px;margin:5px 0}
    button{flex:1;min-width:0;padding:0 1px;height:42px;font:600 14px system-ui;
      border:1px solid #8884;background:#8881;color:inherit;border-radius:7px;cursor:pointer;touch-action:manipulation}
    nav button{height:auto;min-height:38px;font-size:12px;overflow-wrap:anywhere}
    button[aria-pressed=true],button:active{background:#116354;color:white}
    textarea{box-sizing:border-box;width:100%;font:16px/1.6 monospace;padding:10px;
      border-radius:8px;border:1px solid #8887;resize:vertical;margin:6px 0}
    </style><section><nav aria-label="악보 항목"></nav><main></main><footer></footer></section>`;
    host.append(panel);
    const tabs = root.querySelector("nav")!;
    const pad = root.querySelector("footer")!;
    const inputs = new Map<KeyboardField, HTMLTextAreaElement>();
    let field = options.field ?? "chords";
    function button(parent: Element, label: string, action: () => void) {
        const el = doc.createElement("button");
        el.type = "button";
        el.textContent = label;
        el.onmousedown = event => event.preventDefault();
        el.onclick = action;
        parent.append(el);
        return el;
    }
    function row() {
        const line = doc.createElement("div");
        pad.append(line);
        return line;
    }
    function select(next: KeyboardField) {
        field = next;
        const input = inputs.get(field)!;
        inputs.forEach((area, name) => { area.hidden = name !== field; });
        for (const tab of Array.from(tabs.children)) {
            tab.setAttribute("aria-pressed", String(tab.textContent === labels[field]));
        }
        pad.replaceChildren();
        const rhythm = field.endsWith("_rhythm");
        const rows = rhythm ? rhythmKeys : field === "chords" ? chordKeys : noteKeys;
        const edit = (key: string) => {
            let start = input.selectionStart;
            const end = input.selectionEnd;
            if (key === "⌫" && start === end) start = Math.max(0, start - 1);
            const text = key === "⌫" ? "" : insertKey(field, input.value.slice(0, start), key, input.value.slice(end));
            input.setRangeText(text, start, end, "end");
            if (text.length > 1 && text.endsWith(" ")) {
                const caret = start + text.length - 1;
                input.setSelectionRange(caret, caret);
            }
            input.dispatchEvent(new doc.defaultView!.Event("input", {bubbles: true}));
        };
        rows.forEach((keys, i) => {
            const line = row();
            for (const key of keys) {
                const repeat = rhythm && i === 3;
                const label = key === "h" ? "ø" : key.replace(/b/g, "♭").replace(/#/g, "♯").replace(/^n$/, "♮");
                button(line, repeat ? "×" + key : label, () => edit(repeat ? "*" + key : key));
            }
        });
        const controls = row();
        for (const delta of [-1, 1]) button(controls, delta < 0 ? "←" : "→", () => {
            const pos = input.selectionStart === input.selectionEnd ? input.selectionStart + delta :
                delta < 0 ? input.selectionStart : input.selectionEnd;
            input.setSelectionRange(Math.max(0, pos), Math.max(0, pos));
        });
        button(controls, "Space", () => edit(" "));
        button(controls, "↵", () => edit("\n"));
        button(controls, "⌫", () => edit("⌫"));
    }
    for (const name of Object.keys(labels) as KeyboardField[]) {
        button(tabs, labels[name], () => select(name));
        const area = doc.createElement("textarea");
        area.setAttribute("aria-label", labels[name]);
        area.rows = 3;
        area.spellcheck = false;
        area.value = options.source?.[name] ?? "";
        area.setSelectionRange(area.value.length, area.value.length);
        area.oninput = () => options.onChange?.(name, area.value);
        inputs.set(name, area);
        root.querySelector("main")!.append(area);
    }
    select(field);
    return {select, dispose: () => panel.remove()};
}
