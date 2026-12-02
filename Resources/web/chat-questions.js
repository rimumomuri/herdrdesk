// A registered question shown inside the conversation it came from, answered there. Pure: no DOM.

const IMAGE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/>'
  + '<circle cx="6" cy="6.5" r="1.2" fill="currentColor"/><path d="M3 12l3.5-3.5 2.5 2.5 2-2 2 2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';

/** The asker's attached images inside its question card: a thumbnail, the name and a remove button each. */
export function questionFilesHTML(files, busy, copy, escape) {
  return (files || []).map(file => '<span class="attachment-item">'
    + (file.thumbnail ? '<img src="data:image/png;base64,' + file.thumbnail + '" alt="">' : '')
    + '<span>' + escape(file.name) + '</span><button type="button" data-question-remove="' + escape(file.id) + '" aria-label="'
    + copy('removeAttachment') + ' · ' + escape(file.name) + '"' + (busy ? ' disabled' : '') + '>×</button></span>').join('');
}

/** view: {label, canAnswer, feedback, draft, approvalLabel, live, files, filesKey, attachBusy}. approvalLabel is set only while the
 * approval terminal exists. files are the asker's attached images (its conversation's tray), sent with the answer. */
export function questionFormHTML(q, view, copy, escape) {
  const rec = q.recommend || '';
  const hint = rec ? copy('answerHintRecommend').replace('{answer}', () => rec) : copy('answerHint');
  const answer = view.canAnswer
    ? (rec ? '<p class="question-recommend" data-recommend="' + escape(rec) + '">' + escape(copy('recommended')) + ' · <b>' + escape(rec) + '</b></p>' : '')
      + '<textarea name="answer" aria-label="' + escape(hint) + '" placeholder="' + escape(hint) + '" maxlength="2000" rows="2">'
      + escape(view.draft || '') + '</textarea>'
      + '<div class="attachment-list question-files" data-question-files="' + escape(view.filesKey || '') + '">'
      + questionFilesHTML(view.files, view.attachBusy, copy, escape) + '</div><div class="controls">'
      + '<button type="button" class="question-attach" data-question-attach aria-label="' + copy('attachImage') + '" title="' + copy('attachImage') + '"'
      + (view.attachBusy ? ' disabled' : '') + '>' + IMAGE + '</button><input type="file" accept="image/*" multiple hidden data-question-file>'
      + (q.choices || []).map(choice => '<button type="button" data-choice="' + escape(choice) + '">' + escape(choice) + '</button>').join('')
      + '<button type="submit">' + copy('answer') + '</button></div>'
    : '';
  const approval = q.approval
    ? '<button type="button" data-approval ' + (view.live && view.approvalLabel ? '' : 'disabled') + '>'
      + copy(view.approvalLabel ? 'openApproval' : 'approvalUnavailable') + ' · ' + escape(view.approvalLabel || q.approval.role) + '</button>'
    : '';
  return '<form class="question chat-question" data-question="' + q.id + '"><div><strong>' + escape(view.label) + '</strong><small> · '
    + copy(view.feedback) + '</small></div><p>' + escape(q.ask) + '</p>' + answer + approval + '</form>';
}

/** Skip re-rendering the chat's question cards while the person types in one that can still be answered as shown. */
export function keepTyping(requests, focusedId, live, sending) {
  return live && !sending.has(focusedId) && requests.some(q => q.id === focusedId && q.answerable);
}

/** What the waiting popup is about, as a key: a hidden popup stays hidden only while this stays the same. */
export function approvalSignature({ requests = [], troubled = null, kind = '', waiting = null } = {}) {
  if (requests.length) return 'q:' + requests.map(q => q.id).join(',');
  if (troubled) return 'trouble:' + kind + ':' + troubled;
  if (waiting) return 'waiting:' + waiting;
  return '';
}

/** The popup shows while something waits, unless the person hid this same item; hidden, a pill brings it back. */
export function approvalDock(signature, hidden) {
  if (!signature) return { popup: false, pill: false };
  return hidden === signature ? { popup: false, pill: true } : { popup: true, pill: false };
}

export function approvalHeadHTML(count, copy) {
  return '<div class="approval-head"><span>' + copy('approvalWaitingTitle') + ' <b class="approval-count">' + count + '</b></span>'
    + '<button type="button" data-approval-hide>' + copy('approvalHide') + '</button></div>';
}

/** A hidden popup's mark is dropped as soon as something else (or nothing) waits, so a later wait shows again. */
export const keepHidden = (signature, hidden) => hidden && hidden === signature ? hidden : null;

/** The conversation header's state color: something waiting on the person first, then work in progress, else none. */
export const headerState = ({ waiting = false, working = false } = {}) => waiting ? 'answer' : working ? 'working' : '';

/** What to focus when a waiting item is opened: its answer box or action, never the hide button. */
export const APPROVAL_FOCUS = 'textarea,button:not([data-approval-hide]):not(:disabled)';

// A sentence that asks the person for something: a question, or a polite request in Korean, Japanese or English.
const ASKS = /[?？]|주세요|주십시오|주시겠|할까요|될까요|볼까요|줄래|해 줘|알려 줘|ください|ますか|でしょうか|\bplease\b|let me know/i;

/** The last sentence of an answer that asks the person for something, without markdown marks; '' when it only reports. */
export function awaitedAsk(body) {
  const text = String(body || '').replace(/\*\*|__|`/g, '');
  const sentences = text.split('\n').flatMap(line => line.match(/[^。？！]+?(?:[.?!](?=\s|$)|[。？！]|$)/g) || [])
    .map(sentence => sentence.trim()).filter(Boolean);
  return sentences.findLast(sentence => ASKS.test(sentence.replace(/\bhttps?:\/\/\S+/g, ' '))) || '';
}

/** What `role` waits on the person for: its newest reply, when that reply asks something and came after the person's
 *  last message to it: a confirmed send from this page (`lastSentAt`, ms) or a published message record. Null otherwise. */
export function awaitingAnswer(records, role, lastSentAt) {
  const published = (records || []).filter(entry => entry.role === role && entry.kind === 'message').map(entry => Date.parse(entry.at))
    .filter(Number.isFinite);
  const answeredAt = Math.max(lastSentAt || 0, ...published);
  const newest = (records || []).filter(entry => entry.role === role && entry.kind === 'reply' && Number.isFinite(Date.parse(entry.at)))
    .reduce((best, entry) => !best || Date.parse(entry.at) > Date.parse(best.at) ? entry : best, null);
  if (!newest || Date.parse(newest.at) <= answeredAt) return null;
  const ask = awaitedAsk(newest.body);
  return ask ? { at: newest.at, ask } : null;
}

/** When the person last answered this agent: a confirmed send from this page to its session or role, or an answer through
 *  a question card registered by this same session (`ask.answered`). 0 when none. */
export function lastAnswerAt(deliveries, key, role, term) {
  const sent = (deliveries || []).filter(item => item.state === 'sent' && (item.target === key || (role && item.role === role)))
    .map(item => Number(item.at)).filter(Number.isFinite);
  const label = term?.labels || {};
  const card = label['ask.session'] === term?.session ? Date.parse(label['ask.answered']) : NaN;
  return Math.max(0, ...sent, ...(Number.isFinite(card) ? [card] : []));
}
