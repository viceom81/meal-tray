// 에이랩 분류(학교급·교과·업무 갈래) 시험: node weather/test/gallery/levels.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const W = new URL('../../', import.meta.url), C = createRequire(import.meta.url)(new URL('js/gallery-core.js', W).pathname);
const read = (p) => fs.readFileSync(new URL(p, W), 'utf8'), names = (l) => l.map((s) => s.n);

// ① 교육과정 편제(특수교육 기본 교육과정): 학교급마다 있는 교과
assert.deepEqual(names(C.subjectsFor(['초'])), ['국어', '수학', '바른 생활', '슬기로운 생활', '즐거운 생활', '사회', '과학', '실과', '체육', '음악', '미술', '창의적 체험활동', '일상생활 활동', '기타']);
const mid = ['국어', '수학', '사회', '과학', '진로와 직업', '체육', '음악', '미술', '정보통신활용', '생활영어', '보건', '창의적 체험활동', '일상생활 활동', '기타'];
assert.deepEqual(names(C.subjectsFor(['중'])), mid); assert.deepEqual(names(C.subjectsFor(['고·전공'])), mid);
assert.equal(C.subjectsFor([]).length, C.SUBJECTS.length); assert.equal(C.subjectsFor(['초', '중']).length, C.SUBJECTS.length);

// ② 옛 학년 글자도 읽어요
for (const [g, st] of [['초1~2', ['초']], ['초6', ['초']], ['5', ['초']], ['중고', ['중', '고·전공']], ['고2', ['고·전공']], ['전공과', ['고·전공']], ['전학년', ['초', '중', '고·전공']], ['몰라', []]]) assert.deepEqual(C.stagesOf([g]), st, g);
assert.equal(C.gradeText(['초1~2', '초3~4', '중']), '초 1~4학년 · 중'); assert.equal(C.gradeText(['초5~6', '중', '고·전공']), '초·중·고(전공)');
assert.equal(C.gradeText(['중고']), '중 · 고(전공)'); assert.equal(C.gradeText(['전학년']), '초·중·고(전공)'); assert.equal(C.gradeText(['초']), '초');

// ③ 학교급 단추: 건드리지 않은 옛 글자는 그대로, 끄면 그 학교급만 빠져요
assert.deepEqual(C.toggleStage(['초3~4'], '중'), ['초3~4', '중']); assert.deepEqual(C.toggleStage(['초1~2', '초3~4', '중'], '초'), ['중']);
assert.deepEqual(C.toggleStage(['중고'], '중'), ['고·전공']); assert.deepEqual(C.toggleStage(['초'], '전학년'), ['전학년']); assert.deepEqual(C.toggleStage(['전학년'], '초'), ['초']);
assert.ok(C.stageOn(['전학년'], '전학년') && !C.stageOn(['전학년'], '초') && C.stageOn(['중고'], '중'));

// ④ 업무 자료 구분
assert.ok(C.isWork({ subjects: ['biz_docs'] }) && !C.isWork({ subjects: ['math'] }) && !C.isWork({}));
const l = C.cleanLink({ id: 'l-x1', title: '가', url: 'https://viceom81.github.io/a/', subjects: ['career', 'nope'], grades: ['초5~6', '고·전공', '이상함'] });
assert.deepEqual([l.subjects, l.grades], [['career'], ['초5~6', '고·전공']]);

// ⑤ 서버(두 벌)의 이름표가 화면과 같아요 · 글자 길이 한도(학년 10자) · 교과 그림이 있어요
for (const p of ['notices-backend/Code.gs', '../docs/alab-deploy/Code.gs']) {
  const s = read(p), arr = (n) => new Function('return ' + s.match(new RegExp('var ' + n + ' = (\\[[\\s\\S]*?\\]);'))[1])();
  assert.deepEqual(arr('GALM_SUBJ'), C.SUBJECTS.concat(C.WORKS).map((x) => x.k), p); assert.deepEqual(arr('GALM_GRADE').slice(0, 4), C.GRADES.map((x) => x.k), p);
}
assert.ok(C.GRADES.every((g) => g.k.length <= 10));
for (const s of C.SUBJECTS) assert.ok(fs.existsSync(new URL('img/subjects/' + s.k + '.png', W)), s.k);
console.log('levels.test 통과');
