#!/usr/bin/env node
// 首页顶部「卷首」置顶区的总开关。
// 用法：node scripts/home-feature.mjs on | off | status
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../src/data/home-feature.ts', import.meta.url);
const action = process.argv[2] ?? 'status';
const source = readFileSync(file, 'utf8');
const match = source.match(/enabled:\s*(true|false)/);

if (!match) {
  console.error('未在 src/data/home-feature.ts 找到 enabled 开关');
  process.exit(1);
}

const current = match[1] === 'true';

if (action === 'status') {
  console.log(`首页卷首：${current ? '已开启' : '已撤回'}`);
  process.exit(0);
}

if (action !== 'on' && action !== 'off') {
  console.error('用法：node scripts/home-feature.mjs on | off | status');
  process.exit(1);
}

const next = action === 'on';
if (current === next) {
  console.log(`首页卷首本就是「${next ? '已开启' : '已撤回'}」状态，无需改动`);
  process.exit(0);
}

writeFileSync(file, source.replace(/enabled:\s*(true|false)/, `enabled: ${next}`));
console.log(`首页卷首已${next ? '开启' : '撤回'}（本地已修改；提交并推送后生效）`);
