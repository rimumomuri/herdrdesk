import {test} from 'node:test';
import assert from 'node:assert/strict';
import {questionFormHTML, questionFilesHTML, keepTyping} from '../Resources/web/chat-questions.js';

const copy = key => ({answerHint:'답변 입력', answer:'답변', openApproval:'승인 창 열기', approvalUnavailable:'승인 창 없음', answerNeeded:'답변 필요'})[key] || key;
const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const q = {id:'q1', ask:'어느 쪽으로 할까요?', choices:['A안', 'B안'], state:'answerNeeded', answerable:true};

test('an answerable question carries its text, choices, a draft field and a send button in the chat', () => {
  const html = questionFormHTML(q, {label:'킁킁 총괄', canAnswer:true, feedback:'answerNeeded', draft:'초안<'}, copy, escape);
  assert.match(html, /^<form class="question chat-question" data-question="q1">/);
  assert.match(html, /킁킁 총괄/);
  assert.match(html, /어느 쪽으로 할까요\?/);
  assert.match(html, /data-choice="A안"/);
  assert.match(html, /data-choice="B안"/);
  assert.match(html, /<textarea name="answer"[^>]*>초안&lt;<\/textarea>/);
  assert.match(html, /<button type="submit">답변<\/button>/);
});

test('a question that cannot be answered now shows only its text', () => {
  const html = questionFormHTML(q, {label:'킁킁 총괄', canAnswer:false, feedback:'sending'}, copy, escape);
  assert.doesNotMatch(html, /textarea|type="submit"/);
  assert.match(html, /sending/);
});

test('an approval question offers to open the approval terminal, disabled when it is gone', () => {
  const approval = {...q, approval:{address:'t9', role:'kunkun-codex-lead'}};
  assert.match(questionFormHTML(approval, {label:'x', canAnswer:false, feedback:'answerNeeded', approvalLabel:'킁킁 총괄', live:true}, copy, escape),
    /<button type="button" data-approval >승인 창 열기 · 킁킁 총괄<\/button>/);
  assert.match(questionFormHTML(approval, {label:'x', canAnswer:false, feedback:'answerNeeded', live:true}, copy, escape),
    /data-approval disabled>승인 창 없음 · kunkun-codex-lead/);
});

test('a focused answer field is kept only while that question can still be answered', () => {
  const requests = [q];
  assert.equal(keepTyping(requests, 'q1', true, new Set()), true);
  assert.equal(keepTyping(requests, 'q1', false, new Set()), false, 'connection dropped');
  assert.equal(keepTyping([{...q, answerable:false}], 'q1', true, new Set()), false, 'agent can no longer take it');
  assert.equal(keepTyping(requests, 'q1', true, new Set(['q1'])), false, 'already sending');
  assert.equal(keepTyping(requests, 'other', true, new Set()), false, 'not in this chat');
  assert.equal(keepTyping(requests, undefined, true, new Set()), false);
});

test('an answerable question can carry images: a picker, the asker\'s attached images and a remove button for each', () => {
  const files = [{id:'img1', name:'screen<.png', thumbnail:'QUJD'}];
  const html = questionFormHTML(q, {label:'x', canAnswer:true, feedback:'answerNeeded', files, filesKey:'t3:800:7'}, copy, escape);
  assert.match(html, /<button type="button" class="question-attach" data-question-attach[^>]*>/);
  assert.match(html, /<input type="file" accept="image\/\*" multiple hidden data-question-file>/);
  assert.match(html, /data-question-files="t3:800:7"/);
  assert.match(html, /<img src="data:image\/png;base64,QUJD" alt="">/);
  assert.match(html, /screen&lt;\.png/);
  assert.match(html, /data-question-remove="img1"/);
});

test('the image list is empty and the picker is off while images are still being added', () => {
  assert.equal(questionFilesHTML([], false, copy, escape), '');
  assert.match(questionFilesHTML([{id:'a', name:'a.png', thumbnail:''}], true, copy, escape), /data-question-remove="a"[^>]* disabled/);
  const busy = questionFormHTML(q, {label:'x', canAnswer:true, feedback:'answerNeeded', files:[], filesKey:'k', attachBusy:true}, copy, escape);
  assert.match(busy, /data-question-attach[^>]* disabled/);
});

test('a question that cannot be answered has no image picker', () => {
  assert.doesNotMatch(questionFormHTML(q, {label:'x', canAnswer:false, feedback:'sending', files:[{id:'a',name:'a',thumbnail:''}]}, copy, escape), /data-question-attach|data-question-files/);
});

test('a recommended answer shows on the card and in the empty field\'s hint', () => {
  const html = questionFormHTML({...q, recommend: 'A안<'}, {label:'x', canAnswer:true, feedback:'answerNeeded'}, key => ({recommended:'추천', answerHintRecommend:'Enter로 추천대로 답하기: {answer}'})[key] || copy(key), escape);
  assert.match(html, /<p class="question-recommend"[^>]*>추천 · <b>A안&lt;<\/b><\/p>/);
  assert.match(html, /placeholder="Enter로 추천대로 답하기: A안&lt;"/);
  assert.match(html, /data-recommend="A안&lt;"/);
});

test('the request sentence of a finished answer is what the agent waits for', async () => {
  const {awaitedAsk} = await import('../Resources/web/chat-questions.js');
  const lime = '개발용 LIFF 설정은 저장됐고 URL이 LINE 로그인 화면까지 연결됩니다. 현재 Ego Lite TaskSpace 19를 넘겨두었습니다. '
    + '화면의 로그인 버튼을 눌러 본인 LINE 계정 인증과 개발 앱 동의를 마친 뒤, 예약 화면이 열리면 아무것도 입력·제출하지 말고 “열렸어”라고 알려 주세요. '
    + '비밀번호나 토큰은 보내지 마세요. 인증 후 제가 예약 화면 로딩만 확인하겠습니다.';
  assert.equal(awaitedAsk(lime), '화면의 로그인 버튼을 눌러 본인 LINE 계정 인증과 개발 앱 동의를 마친 뒤, 예약 화면이 열리면 아무것도 입력·제출하지 말고 “열렸어”라고 알려 주세요.');
  assert.equal(awaitedAsk('PR #12를 열었습니다.\n머지할까요?'), '머지할까요?');
  assert.equal(awaitedAsk('Which one should I ship? I tested both.'), 'Which one should I ship?');
  assert.equal(awaitedAsk('どちらで進めますか。ご確認ください。'), 'ご確認ください。');
  assert.equal(awaitedAsk('**확인해 주세요**: 화면이 열렸는지'), '확인해 주세요: 화면이 열렸는지');
  assert.equal(awaitedAsk('테스트 12개 통과했고 PR을 올렸습니다. 비밀번호는 보내지 마세요.'), '', 'a report asks nothing');
  assert.equal(awaitedAsk(''), '');
});

test('an agent waits for an answer only while its newest reply is newer than the person\'s last message', async () => {
  const {awaitingAnswer} = await import('../Resources/web/chat-questions.js');
  const ask = {role:'lime', kind:'reply', at:'2026-12-02T00:11:00Z', body:'열리면 “열렸어”라고 알려 주세요.'};
  const report = {role:'lime', kind:'reply', at:'2026-12-02T00:12:00Z', body:'로그만 정리했습니다.'};
  const other = {role:'kunkun', kind:'reply', at:'2026-12-02T00:13:00Z', body:'확인해 주세요.'};
  const progress = {role:'lime', kind:'progress', at:'2026-12-02T00:14:00Z', body:'확인해 주세요?'};
  assert.deepEqual(awaitingAnswer([ask, other, progress], 'lime', Date.parse('2026-12-02T00:00:00Z')), {at:ask.at, ask:'열리면 “열렸어”라고 알려 주세요.'});
  assert.equal(awaitingAnswer([ask], 'lime', Date.parse('2026-12-02T00:11:30Z')), null, 'the person already answered');
  assert.equal(awaitingAnswer([ask, report], 'lime', 0), null, 'a newer report replaced the request');
  assert.deepEqual(awaitingAnswer([ask], 'lime', undefined)?.ask, '열리면 “열렸어”라고 알려 주세요.');
});

test('a question mark inside a link is not a question', async () => {
  const {awaitedAsk} = await import('../Resources/web/chat-questions.js');
  assert.equal(awaitedAsk('Done. Report: https://example.test/report?run=42.'), '');
  assert.equal(awaitedAsk('보고서는 https://example.test/r?id=1 에 있습니다. 머지할까요?'), '머지할까요?');
});

test('a published message from the person counts as the answer', async () => {
  const {awaitingAnswer} = await import('../Resources/web/chat-questions.js');
  const ask = {role:'lime', kind:'reply', at:'2026-12-02T00:11:00Z', body:'열리면 알려 주세요.'};
  const answered = {role:'lime', kind:'message', at:'2026-12-02T00:12:00Z', body:'열렸어'};
  const elsewhere = {role:'kunkun', kind:'message', at:'2026-12-02T00:12:00Z', body:'열렸어'};
  assert.equal(awaitingAnswer([ask, answered], 'lime', 0), null);
  assert.equal(awaitingAnswer([ask, elsewhere], 'lime', 0)?.ask, '열리면 알려 주세요.');
});

test('the person\'s last answer: a confirmed send or a question-card answer of this session', async () => {
  const {lastAnswerAt} = await import('../Resources/web/chat-questions.js');
  const term = {session:'s1', labels:{'ask.answered':'2026-12-02T00:20:00Z', 'ask.session':'s1'}};
  const sends = [{target:'t1:s1', state:'sent', at:Date.parse('2026-12-02T00:10:00Z')},
    {target:'t1:s1', state:'failed', at:Date.parse('2026-12-02T00:30:00Z')}, {role:'lime', state:'sent', at:Date.parse('2026-12-02T00:15:00Z')}];
  assert.equal(lastAnswerAt(sends, 't1:s1', 'lime', term), Date.parse('2026-12-02T00:20:00Z'));
  assert.equal(lastAnswerAt(sends, 't1:s1', 'lime', {...term, labels:{...term.labels, 'ask.session':'old'}}), Date.parse('2026-12-02T00:15:00Z'), 'an answer to an earlier session');
  assert.equal(lastAnswerAt([], 'x', 'y', {}), 0);
});
