import { NextResponse } from 'next/server';
import { isBeijingIp } from '@/lib/beijing-net';

// 必须动态执行：结果取决于访问者 IP，不能被预渲染或缓存。
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * 取访问者真实 IP。
 *
 * 生产拓扑只有一跳：客户端 → Caddy(443) → 容器 127.0.0.1:3000（见 AGENTS.md）。
 * 容器端口不对公网开放，所以 Caddy 追加的 X-Forwarded-For 末项就是真实客户端地址；
 * 取末项而不是首项，避免客户端伪造请求头绕过判断。
 */
function clientIp(request: Request): string | null {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  const realIp = request.headers.get('x-real-ip');
  return realIp ? realIp.trim() : null;
}

export async function GET(request: Request) {
  // 仅开发环境：?ip=1.2.3.4 用于本地验收网段判定
  let ip: string | null = null;
  if (process.env.NODE_ENV !== 'production') {
    ip = new URL(request.url).searchParams.get('ip');
  }
  if (!ip) ip = clientIp(request);

  const beijing = ip ? isBeijingIp(ip) : false;

  return NextResponse.json(
    { beijing, ip: ip ?? null },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex',
      },
    }
  );
}
