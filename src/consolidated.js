import { meetingNumber, sortMeetings } from "./model.js";

export const statusLabels = {
  open: "進行中 / Open",
  blocked: "待協調 / Pending coordination",
  closed: "已關閉 / Closed",
};

export const reportHeadings = [
  "Item\n項次", "議題 / Topic", "內容 / Description", "備註 / Note", "負責人 / Owner",
];

const lines = text => (text || "").split("\n").filter(line => line.trim());
const technicalReferences = line => new Set(
  (line.toUpperCase().match(/[A-Z][A-Z\d.&-]+[\d][A-Z\d.&-]*|\d{1,4}[/-]\d{1,2}(?:[/-]\d{1,2})?/g) || [])
    .map(reference => reference.replace(/[.-]+$/, "")),
);

function bilingualLines(zh, en, discussion) {
  const chinese = lines(zh), english = lines(en);
  if (!chinese.length || !english.length) return [...chinese, ...english].join("\n");
  if (discussion && chinese.length === 1 && english.length === 1)
    return [chinese[0], english[0]].join("\n");

  const references = english.map(technicalReferences);
  const candidates = chinese.map(line => {
    const keys = technicalReferences(line);
    return references.flatMap((refs, index) =>
      [...keys].some(key => refs.has(key)) ? [index] : [],
    );
  });
  const used = new Set();
  const paired = chinese.flatMap((line, index) => {
    const [match] = candidates[index];
    if (candidates[index].length !== 1 ||
        candidates.filter(indices => indices.includes(match)).length !== 1)
      return [line];
    used.add(match);
    return [line, english[match].replace(/^\s*[•●]\s*/, "")];
  });
  return [...paired, ...english.filter((_, index) => !used.has(index))].join("\n");
}

const bilingualField = (zh, en) => [zh, en].filter(Boolean).join("\n");

export function consolidatedDraft(meetings, selectedIds) {
  const selected = sortMeetings({ meetings: meetings.filter(meeting => selectedIds.has(meeting.id)) }).meetings;
  const byIssue = new Map();
  for (const meeting of selected) {
    for (const entry of meeting.entries) {
      const issue = byIssue.get(entry.issueId) || { topic: "", weeks: [] };
      const topic = bilingualField(entry.topic, entry.topicEn);
      if (topic) issue.topic = topic;
      issue.weeks.push({
        label: [meetingNumber(meeting) ? `第 ${meetingNumber(meeting)} 次` : meeting.title, meeting.date].filter(Boolean).join(" · "),
        slides: bilingualLines(entry.summary, entry.summaryEn, false),
        discussion: bilingualLines(entry.description, entry.descriptionEn, true),
        note: bilingualField(entry.note, entry.noteEn),
        status: statusLabels[entry.status] || "",
        owner: bilingualField(entry.owner, entry.ownerEn),
      });
      byIssue.set(entry.issueId, issue);
    }
  }
  return {
    date: selected.map(meeting => meeting.date).join("、"),
    number: selected.map(meeting => meetingNumber(meeting)).filter(Boolean).join("、"),
    issues: [...byIssue.values()],
  };
}
