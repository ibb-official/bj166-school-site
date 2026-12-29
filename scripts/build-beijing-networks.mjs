#!/usr/bin/env node
// 生成北京网段清单 src/data/beijing-networks.json
//
// 数据源（两个，取并集，满足「可多不能少」）：
//   1. DB-IP City Lite      CC BY 4.0        https://db-ip.com/db/download/ip-to-city-lite
//   2. MaxMind GeoLite2 City  GeoLite2 许可   经 sapics/ip-location-db 镜像
//
// 用法：
//   node scripts/build-beijing-networks.mjs            下载（或用缓存）并重新生成
//   node scripts/build-beijing-networks.mjs --offline  只用本地缓存
//
// 缓存目录：.cache/networks/（已在 .gitignore 中，不入库）
import { existsSync, mkdirSync, writeFileSync, statSync, createReadStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.cache', 'networks');
const OUT = path.join(ROOT, 'src', 'data', 'beijing-networks.json');
const OFFLINE = process.argv.includes('--offline');

const SOURCES = [
  {
    name: 'db-ip-city-lite',
    license: 'CC BY 4.0 (DB-IP)',
    url: 'https://download.db-ip.com/free/dbip-city-lite-2026-12.csv.gz',
    file: 'dbip-city-lite.csv.gz',
    // 字段：起,止,大洲,国家,省,城市,纬度,经度
    isBeijing: (f) => f[3] === 'CN' && f[4] === 'Beijing',
  },
  {
    name: 'geolite2-city',
    license: 'GeoLite2 License (MaxMind)',
    url: 'https://github.com/sapics/ip-location-db/releases/download/latest/geolite2-city-ipv4.csv.gz',
    file: 'geolite2-city-ipv4.csv.gz',
    // 字段：起,止,国家,省,州,城市,邮编,纬度,经度,时区
    isBeijing: (f) => f[2] === 'CN' && f[3] === 'Beijing',
  },
  {
    name: 'geolite2-city-v6',
    license: 'GeoLite2 License (MaxMind)',
    url: 'https://github.com/sapics/ip-location-db/releases/download/latest/geolite2-city-ipv6.csv.gz',
    file: 'geolite2-city-ipv6.csv.gz',
    // 字段同上
    isBeijing: (f) => f[2] === 'CN' && f[3] === 'Beijing',
  },
];

// 人工补充：两个数据源都漏掉、但确认属于北京出口的网段。
// 追加后重新运行本脚本即可并入清单。
const EXTRA = [];

/* ---------- IP 与 CIDR 运算 ---------- */

function parseIPv4(text) {
  const parts = text.split('.');
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value << 8n) | BigInt(octet);
  }
  return value;
}

function parseIPv6(text) {
  const raw = text.split('%')[0];
  if (!raw.includes(':')) return null;
  let head = raw;
  let tail = '';
  if (raw.includes('::')) {
    const [h, t] = raw.split('::');
    head = h;
    tail = t ?? '';
  }
  const fill = (s) => (s === '' ? [] : s.split(':'));
  const headParts = fill(head);
  const tailParts = fill(tail);
  const expand = (part) => {
    if (part.includes('.')) {
      const v4 = parseIPv4(part);
      return v4 === null ? null : [Number((v4 >> 16n) & 0xffffn), Number(v4 & 0xffffn)];
    }
    return [parseInt(part, 16)];
  };
  const headGroups = [];
  for (const part of headParts) {
    const e = expand(part);
    if (!e) return null;
    headGroups.push(...e);
  }
  const tailGroups = [];
  for (const part of tailParts) {
    const e = expand(part);
    if (!e) return null;
    tailGroups.push(...e);
  }
  const zeros = 8 - headGroups.length - tailGroups.length;
  if (raw.includes('::') ? zeros < 0 : zeros !== 0) return null;
  const groups = [...headGroups, ...new Array(raw.includes('::') ? zeros : 0).fill(0), ...tailGroups];
  if (groups.length !== 8 || groups.some((g) => !Number.isInteger(g) || g < 0 || g > 0xffff)) return null;
  return groups.reduce((acc, g) => (acc << 16n) | BigInt(g), 0n);
}

const BITS = { v4: 32, v6: 128 };

function rangeToCidrs(start, end, bits) {
  const out = [];
  let current = start;
  const max = (1n << BigInt(bits)) - 1n;
  while (current <= end) {
    // 以 current 为起点，能取的最大对齐块
    let size = 1n;
    let prefix = bits;
    while (prefix > 0) {
      const next = size << 1n;
      if (current % next !== 0n) break;
      if (current + next - 1n > end) break;
      size = next;
      prefix--;
    }
    out.push([current, prefix]);
    current += size;
    if (current > max) break;
  }
  return out;
}

function formatIPv4(value) {
  return [24n, 16n, 8n, 0n].map((shift) => Number((value >> shift) & 0xffn)).join('.');
}

function formatIPv6(value) {
  const groups = [];
  for (let i = 7; i >= 0; i--) groups.push(Number((value >> BigInt(i * 16)) & 0xffffn));
  // 压缩最长的连续 0 段
  let bestStart = -1;
  let bestLen = 0;
  let runStart = -1;
  for (let i = 0; i <= groups.length; i++) {
    if (i < groups.length && groups[i] === 0) {
      if (runStart < 0) runStart = i;
    } else if (runStart >= 0) {
      const len = i - runStart;
      if (len > bestLen) {
        bestLen = len;
        bestStart = runStart;
      }
      runStart = -1;
    }
  }
  const hex = groups.map((g) => g.toString(16));
  if (bestLen < 2) return hex.join(':');
  return `${hex.slice(0, bestStart).join(':')}::${hex.slice(bestStart + bestLen).join(':')}`;
}

/**
 * 合并重叠与相邻的网段，减少条目数。
 * 做法：按地址排序 → 合并成互不相交的区间 → 每个区间再拆成最少的 CIDR。
 * 比直接合并 CIDR 更简单，也不会漏。
 */
function mergeRanges(ranges, bits) {
  const sorted = [...ranges].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1));
  const merged = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1] + 1n) {
      if (end > last[1]) last[1] = end;
    } else {
      merged.push([start, end]);
    }
  }
  const cidrs = [];
  for (const [start, end] of merged) cidrs.push(...rangeToCidrs(start, end, bits));
  return cidrs;
}

/* ---------- 读取与汇总 ---------- */

function ensure(source) {
  const target = path.join(CACHE, source.file);
  if (existsSync(target) && statSync(target).size > 0) return target;
  if (OFFLINE) throw new Error(`离线模式下缺少缓存：${target}`);
  mkdirSync(CACHE, { recursive: true });
  console.log(`下载 ${source.name} …`);
  execFileSync('curl', ['-fsSL', '--retry', '3', '-o', target, source.url], { stdio: 'inherit' });
  return target;
}

const collected = { v4: [], v6: [] };
const stats = [];

// 用流式解压逐行读取，避免一次性把几百 MB 解压进内存。
async function forEachLine(file, onLine) {
  const stream = createReadStream(file).pipe(createGunzip()).setEncoding('utf8');
  let buffer = '';
  for await (const chunk of stream) {
    buffer += chunk;
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      onLine(buffer.slice(0, index));
      buffer = buffer.slice(index + 1);
    }
  }
  if (buffer) onLine(buffer);
}

for (const source of SOURCES) {
  const file = ensure(source);
  let v4Ranges = 0;
  let v6Ranges = 0;
  await forEachLine(file, (line) => {
    if (!line) return;
    const fields = line.split(',');
    if (!source.isBeijing(fields)) return;
    const isV6 = fields[0].includes(':');
    const start = isV6 ? parseIPv6(fields[0]) : parseIPv4(fields[0]);
    const end = isV6 ? parseIPv6(fields[1]) : parseIPv4(fields[1]);
    if (start === null || end === null || end < start) return;
    collected[isV6 ? 'v6' : 'v4'].push([start, end]);
    if (isV6) v6Ranges++;
    else v4Ranges++;
  });
  stats.push({ name: source.name, license: source.license, url: source.url, v4Ranges, v6Ranges });
  console.log(`${source.name}：IPv4 ${v4Ranges} 段，IPv6 ${v6Ranges} 段`);
}

for (const cidr of EXTRA) {
  const [addr, prefixText] = cidr.split('/');
  const isV6 = addr.includes(':');
  const value = isV6 ? parseIPv6(addr) : parseIPv4(addr);
  if (value === null) throw new Error(`EXTRA 中的网段无法解析：${cidr}`);
  const bits = BITS[isV6 ? 'v6' : 'v4'];
  const size = 1n << BigInt(bits - Number(prefixText));
  collected[isV6 ? 'v6' : 'v4'].push([value, value + size - 1n]);
}

const v4 = mergeRanges(collected.v4, 32).map(([value, prefix]) => `${formatIPv4(value)}/${prefix}`);
const v6 = mergeRanges(collected.v6, 128).map(([value, prefix]) => `${formatIPv6(value)}/${prefix}`);

const output = {
  _comment:
    '北京网段清单，由 scripts/build-beijing-networks.mjs 生成，请勿手改。' +
    '两个数据源取并集（可多不可少），宁可多收也不漏收。',
  generatedAt: new Date().toISOString().slice(0, 10),
  sources: stats,
  extra: EXTRA,
  ipv4: v4,
  ipv6: v6,
};

writeFileSync(OUT, `${JSON.stringify(output, null, 0)}\n`);
console.log(`\n合并后：IPv4 ${v4.length} 个 CIDR，IPv6 ${v6.length} 个 CIDR`);
console.log(`写入 ${path.relative(ROOT, OUT)}（${(statSync(OUT).size / 1024).toFixed(0)} KB）`);
