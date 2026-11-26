import { consolidatedDraft, reportHeadings } from "./consolidated.js";
import { meetingNumber, sortMeetings } from "./model.js";

export function openConsolidatedReport({ meetings, dialog, modal, esc, exportReport }) {
  const ordered = sortMeetings({ meetings: [...meetings] }).meetings;
  const selectedIds = new Set();
  let draft;
  const error = '<p id="modal-error" role="alert"></p>';

  function selectMeetings() {
    modal("多週會議紀錄彙整", `
      <fieldset class="report-select"><legend>選擇會議（可選不連續週次）</legend>
      ${ordered.map(meeting => `
        <label><input type="checkbox" name="meeting" value="${esc(meeting.id)}" ${selectedIds.has(meeting.id) ? "checked" : ""}>
        <span>${esc(meeting.title || (meetingNumber(meeting) ? `第 ${meetingNumber(meeting)} 次週會` : "未命名會議"))} · ${esc(meeting.date)} · ${meeting.entries.length} 個議題</span></label>`).join("")}
      </fieldset>${error}<button type="submit" class="primary">預覽彙整</button>`,
    data => {
      const chosen = new Set(data.getAll("meeting"));
      if (!chosen.size) throw Error("請至少選擇一場會議。");
      const next = consolidatedDraft(ordered, chosen);
      if (!next.issues.length) throw Error("選取的會議沒有可匯出的議題。");
      if (!draft || chosen.size !== selectedIds.size || [...chosen].some(id => !selectedIds.has(id)))
        draft = next;
      selectedIds.clear();
      for (const id of chosen) selectedIds.add(id);
      dialog.close();
      preview();
    });
  }

  function preview() {
    const area = (label, value, issue, field, week) => `
      <label class="report-field">${label}<textarea data-issue="${issue}" data-field="${field}" ${week === undefined ? "" : `data-week="${week}"`} rows="${Math.min(8, Math.max(2, value.split("\n").length))}">${esc(value)}</textarea></label>`;
    modal("多週 Word 匯出預覽", `
      <div class="report-preview">
      <p>${esc(draft.date)} · 共 ${draft.issues.length} 個議題</p>
      <p>可在草稿中調整文字、排列中英文或移動議題。調整僅用於本次匯出。</p>
      <div class="report-table-wrap" tabindex="0" aria-label="彙整預覽表格"><table class="report-table">
        <thead><tr>${reportHeadings.map(heading => `<th scope="col">${esc(heading)}</th>`).join("")}</tr></thead>
        ${draft.issues.map((issue, index) => `<tbody>
          ${issue.weeks.map((week, weekIndex) => `<tr>
            ${weekIndex ? "" : `<td rowspan="${issue.weeks.length}">${index + 1}</td>
              <td rowspan="${issue.weeks.length}">${area("議題名稱", issue.topic, index, "topic")}
              <div class="report-move"><button type="button" data-move="${index}" data-offset="-1" aria-label="上移議題 ${index + 1}" ${index ? "" : "disabled"}>↑</button>
              <button type="button" data-move="${index}" data-offset="1" aria-label="下移議題 ${index + 1}" ${index + 1 < draft.issues.length ? "" : "disabled"}>↓</button></div></td>`}
            <td><strong class="report-week">${esc(week.label)}</strong>
              ${area("簡報重點", week.slides, index, "slides", weekIndex)}
              ${area("會議討論", week.discussion, index, "discussion", weekIndex)}</td>
            <td>${area("狀態", week.status, index, "status", weekIndex)}
              ${area("備註", week.note, index, "note", weekIndex)}</td>
            <td>${area("負責人", week.owner, index, "owner", weekIndex)}</td>
          </tr>`).join("")}</tbody>`).join("")}
      </table></div>
      ${error}<div class="report-actions"><button id="report-back" type="button" class="secondary">返回選擇會議</button>
        <button type="submit" class="primary">匯出 Word (.docx)</button></div></div>`,
    () => exportReport(draft));
    for (const field of dialog.querySelectorAll("textarea[data-field]")) {
      field.oninput = () => {
        const { issue, week, field: key } = field.dataset;
        const entry = draft.issues[issue];
        (week === undefined ? entry : entry.weeks[week])[key] = field.value;
      };
    }
    for (const button of dialog.querySelectorAll("[data-move]")) {
      button.onclick = () => {
        const index = Number(button.dataset.move);
        const target = index + Number(button.dataset.offset);
        [draft.issues[index], draft.issues[target]] = [draft.issues[target], draft.issues[index]];
        dialog.close();
        preview();
        dialog.querySelector(`[data-issue="${target}"][data-field="topic"]`).focus();
      };
    }
    dialog.querySelector("#report-back").onclick = () => {
      dialog.close();
      selectMeetings();
    };
  }

  selectMeetings();
}
