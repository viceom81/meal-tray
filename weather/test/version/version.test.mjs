// 코드·그림을 고치고 판 번호(지문표)를 안 올리면 교실에 옛 파일이 계속 나와요 → 자동 시험에서 잡아요
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
execFileSync(process.execPath, ['tools/bump-version.mjs', '--check'], { cwd: fileURLToPath(new URL('../../', import.meta.url)), stdio: 'inherit' });
console.log('version ok');
