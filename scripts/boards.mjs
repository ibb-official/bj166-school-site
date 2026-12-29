#!/usr/bin/env node
// 首页展板的开关与状态查询。
//
// 用法：
//   node scripts/boards.mjs status            当前时区、哪些展板在时间窗内、默认展示谁
//   node scripts/boards.mjs list              列出全部展板
//   node scripts/boards.mjs on  [id]          开启展板（默认 2026-yearend）
//   node scripts/boards.mjs off [id]          撤回展板（默认 2026-yearend）
//
// 兼容旧命令：npm run feature:on / feature:off / feature:status 等价于不带 id 的 on / off / status。
// 判定逻辑直接复用 src/data/home-boards.ts，不在这里重复实现。
// 改动只在本地，提交并推送后才生效。
import { readFileSync, writeFileSync } from 'node:fs';
import {
  DEFAULT_TIME_ZONE,
  getActiveBoards,
  getDefaultBoardId,
  getZonedParts,
  homeBoards,
} from '../src/data/home-boards.ts';

const DEFAULT_ID = '2026-yearend';
const file = new URL('../src/data/home-boards.ts', import.meta.url);
const source = readFileSync(file, 'utf8');
const [action = 'status', id = DEFAULT_ID] = process.argv.slice(2);

function setEnabled(targetId, next) {
  const pattern = new RegExp(`(id:\\s*'${targetId}'[\\s\\S]*?enabled:\\s*)(true|false)`);
  const match = source.match(pattern);
  if (!match) {
    console.error(`未在 src/data/home-boards.ts 找到展板「${targetId}」的 enabled 开关`);
    process.exit(1);
  }
  if ((match[2] === 'true') === next) {
    console.log(`展板「${targetId}」本就是「${next ? '已开启' : '已撤回'}」状态，无需改动`);
    process.exit(0);
  }
  writeFileSync(file, source.replace(pattern, `$1${next}`));
  console.log(`展板「${targetId}」已${next ? '开启' : '撤回'}（本地已修改；提交并推送后生效）`);
}

function status() {
  const now = new Date();
  const parts = getZonedParts(now, DEFAULT_TIME_ZONE);
  const pad = (value) => String(value).padStart(2, '0');
  console.log(
    `当前（${DEFAULT_TIME_ZONE}）：${parts.year}-${pad(parts.month)}-${pad(parts.day)} ` +
      `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`
  );

  const active = getActiveBoards(homeBoards, now);
  const activeIds = new Set(active.map((board) => board.id));
  for (const board of homeBoards) {
    const state = !board.enabled ? '已撤回' : activeIds.has(board.id) ? '展示中' : '未到时间';
    console.log(
      `  [${state}] ${board.label}（${board.id}） 优先级 ${board.priority}  ${board.start} → ${board.end}`
    );
  }

  const defaultId = getDefaultBoardId(active);
  const chosen = active.find((board) => board.id === defaultId);
  console.log(`默认展示：${chosen ? `${chosen.label}（${chosen.id}）` : '标准首页'}`);
}

if (action === 'status') {
  status();
} else if (action === 'list') {
  for (const board of homeBoards) {
    console.log(
      `${board.id}\t${board.label}\t优先级 ${board.priority}\t${board.enabled ? '已开启' : '已撤回'}\t${board.start} → ${board.end}`
    );
  }
} else if (action === 'on') {
  setEnabled(id, true);
} else if (action === 'off') {
  setEnabled(id, false);
} else {
  console.error('用法：node scripts/boards.mjs status | list | on [id] | off [id]');
  process.exit(1);
}
