import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { consolidatedDraft } from "../src/consolidated.js";
import { exportConsolidatedDocx } from "../src/office.js";

test("nonconsecutive meetings group by issue ID, preserve bilingual text and export separate week cells", () => {
  const entry = {
    issueId: "one", topic: "A 站測試", topicEn: "Station A test",
    summary: "• 提送 DOC-12\n• 確認安全條件",
    summaryEn: "Pending site access\n• Submitted DOC-12",
    description: "確認時段", descriptionEn: "Confirm the time",
    note: "需追蹤", owner: "測試組", status: "open",
  };
  const meetings = [
    { id: "223", number: 223, date: "2026-11-04", entries: [
      { ...entry, topic: "A 站測試程序", summary: "", summaryEn: "" },
      { ...entry, issueId: "two", topic: "A 站測試程序", note: "獨立議題" },
    ] },
    { id: "222", number: 222, date: "2026-10-28", entries: [
      { ...entry, note: "未選週次" },
    ] },
    { id: "219", number: 219, date: "2026-09-09", entries: [entry] },
  ];
  const before = structuredClone(meetings);
  const draft = consolidatedDraft(meetings, new Set(["223", "219"]));
  assert.equal(draft.number, "219、223");
  assert.equal(draft.issues.length, 2);
  assert.deepEqual(draft.issues[0].weeks.map(week => week.label), [
    "第 219 次 · 2026-09-09", "第 223 次 · 2026-11-04",
  ]);
  assert.equal(draft.issues[0].weeks[0].slides,
    "• 提送 DOC-12\nSubmitted DOC-12\n• 確認安全條件\nPending site access");
  assert.equal(draft.issues[0].weeks[0].discussion, "確認時段\nConfirm the time");
  draft.issues[0].topic = "本次改名 <草稿>";
  const xml = strFromU8(unzipSync(exportConsolidatedDocx(draft))["word/document.xml"]);
  assert.equal([...xml.matchAll(/<w:gridCol /g)].length, 5);
  assert.equal([...xml.matchAll(/<w:tr>/g)].length, 4);
  assert.equal([...xml.matchAll(/w:vMerge w:val="continue"/g)].length, 2);
  assert.equal([...xml.matchAll(/本次改名 &lt;草稿&gt;/g)].length, 1);
  assert.match(xml, /原始紀錄未列簡報重點/);
  assert.match(xml, /獨立議題/);
  assert.doesNotMatch(xml, /未選週次/);
  assert.deepEqual(meetings, before);
});
