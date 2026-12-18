// AI 에이전트 입장 예시. 사람과 똑같은 주소(/api/join, /api/walk, /api/say)를 쓴다.
// 실행: node ai-example.js              (오피스 채팅 서버가 켜져 있어야 해요)
//       node ai-example.js 하루봇 odaeri  (이름과 캐릭터 바꾸기)
// 지금은 정해진 말을 하며 돌아다니는 연습용이에요. 나중에 이 자리에 Claude 같은 AI를 연결하면
// 채팅을 읽고(/api/events) 스스로 판단해 움직이고 말하게 만들 수 있어요.
const BASE = process.env.OFFICE_URL || 'http://localhost:3300';
const NAME = process.argv[2] || '오피스봇';
const AVATAR = process.argv[3] || 'rjuim';

const post = async (path, body) => {
  const r = await fetch(BASE + '/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d;
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const LINES = ['안녕하세요! 오늘도 좋은 하루예요 🙂', '회의실 화면에 이번 주 일정 띄워 둘게요.', '휴게실 커피 한 잔 어때요?', '체력단련실에서 스트레칭 5분!', '사무실은 집중 모드예요.'];

(async () => {
  const { token, me } = await post('join', { name: NAME, avatar: AVATAR, kind: 'ai' });
  console.log(`${me.name}(AI) 입장했어요. 끄려면 Ctrl+C`);
  const bye = async () => { try { await post('leave', { token }); } catch (e) {} process.exit(0); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
  await post('say', { token, text: LINES[0] });
  for (let i = 1; ; i++) {
    const a = Math.random() * Math.PI * 2;
    await post('walk', { token, dx: Math.cos(a), dy: Math.sin(a), ms: 700 + Math.random() * 1300 });
    await wait(2500 + Math.random() * 2500);
    if (i % 3 === 0) await post('say', { token, text: LINES[Math.floor(i / 3) % LINES.length] });
  }
})().catch(e => { console.error('문제가 생겼어요:', e.message); process.exit(1); });
