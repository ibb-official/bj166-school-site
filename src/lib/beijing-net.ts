// 北京网段匹配。清单由 scripts/build-beijing-networks.mjs 生成，
// 两个数据源取并集（可多不可少）；约 700KB，**只在服务端加载，不进前端包**。
import networks from '../data/beijing-networks.json';

type Range = { start: bigint; end: bigint };

// 不用 BigInt 字面量（1n）：tsconfig target 是 ES2017，字面量不被支持。
// 运行时 Node 22 与现代浏览器都支持 BigInt 本身，只是不能写成字面量。
const ZERO = BigInt(0);
const ONE = BigInt(1);
const BYTE = BigInt(8);
const GROUP = BigInt(16);
const HALF = BigInt(32);
const MASK_16 = BigInt(0xffff);
const MASK_32 = BigInt(0xffffffff);

function parseIPv4(text: string): bigint | null {
  const parts = text.split('.');
  if (parts.length !== 4) return null;
  let value = ZERO;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value << BYTE) | BigInt(octet);
  }
  return value;
}

function parseIPv6(text: string): bigint | null {
  const raw = text.trim().split('%')[0];
  if (!raw.includes(':')) return null;
  const doubleColon = raw.includes('::');
  const [headText, tailText = ''] = doubleColon ? raw.split('::') : [raw, ''];
  const expand = (segment: string): number[] | null => {
    if (segment === '') return [];
    const groups: number[] = [];
    for (const part of segment.split(':')) {
      if (part.includes('.')) {
        const v4 = parseIPv4(part);
        if (v4 === null) return null;
        groups.push(Number((v4 >> GROUP) & MASK_16), Number(v4 & MASK_16));
      } else {
        if (!/^[0-9a-fA-F]{1,4}$/.test(part)) return null;
        groups.push(parseInt(part, 16));
      }
    }
    return groups;
  };
  const head = expand(headText);
  const tail = doubleColon ? expand(tailText) : [];
  if (head === null || tail === null) return null;
  const zeros = 8 - head.length - tail.length;
  if (doubleColon ? zeros < 0 : zeros !== 0) return null;
  const groups = [...head, ...new Array(doubleColon ? zeros : 0).fill(0), ...tail];
  if (groups.length !== 8) return null;
  return groups.reduce((acc, group) => (acc << GROUP) | BigInt(group), ZERO);
}

/** IPv4-mapped IPv6（::ffff:1.2.3.4）按 IPv4 处理 */
function normalize(raw: string): { value: bigint; family: 4 | 6 } | null {
  const text = raw.trim();
  if (!text) return null;
  if (text.includes(':')) {
    const value = parseIPv6(text);
    if (value === null) return null;
    // ::ffff:a.b.c.d 的高 96 位是 0…0ffff，对应的 IPv4 取低 32 位
    if (value >> HALF === MASK_16) {
      return { value: value & MASK_32, family: 4 };
    }
    return { value, family: 6 };
  }
  const value = parseIPv4(text);
  return value === null ? null : { value, family: 4 };
}

function buildRanges(cidrs: string[], bits: number): Range[] {
  const ranges: Range[] = [];
  for (const cidr of cidrs) {
    const [addr, prefixText] = cidr.split('/');
    const value = bits === 32 ? parseIPv4(addr) : parseIPv6(addr);
    const prefix = Number(prefixText);
    if (value === null || !Number.isInteger(prefix) || prefix < 0 || prefix > bits) continue;
    const size = ONE << BigInt(bits - prefix);
    ranges.push({ start: value, end: value + size - ONE });
  }
  // 合并成互不相交、按起点排序的区间，便于二分查找
  ranges.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const merged: Range[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end + ONE) {
      if (range.end > last.end) last.end = range.end;
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

let cache: { v4: Range[]; v6: Range[] } | null = null;

function getRanges() {
  if (!cache) {
    cache = {
      v4: buildRanges(networks.ipv4, 32),
      v6: buildRanges(networks.ipv6, 128),
    };
  }
  return cache;
}

function contains(ranges: Range[], value: bigint): boolean {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const range = ranges[mid];
    if (value < range.start) high = mid - 1;
    else if (value > range.end) low = mid + 1;
    else return true;
  }
  return false;
}

/** 判断一个 IP 是否落在北京网段清单内。无法解析的地址按「不是北京」处理。 */
export function isBeijingIp(raw: string): boolean {
  const parsed = normalize(raw);
  if (!parsed) return false;
  const { v4, v6 } = getRanges();
  return parsed.family === 4 ? contains(v4, parsed.value) : contains(v6, parsed.value);
}

export const beijingNetworkMeta = {
  generatedAt: networks.generatedAt,
  sources: networks.sources.map((source) => ({ name: source.name, license: source.license })),
  ipv4Count: networks.ipv4.length,
  ipv6Count: networks.ipv6.length,
};
