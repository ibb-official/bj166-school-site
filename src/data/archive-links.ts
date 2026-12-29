import { newsList } from './news';

const PUNCT = /[\s，。！？、；：“”‘’（）()［］【】\[\]｜|·．.,!?;:'"“”‘’—\-…~～《》<>]/g;

export function normalizeTitle(value: string) {
  return value.replace(PUNCT, '').toLowerCase();
}

const normalizedNews = newsList.map((item) => ({
  id: item.id,
  sourceKey: normalizeTitle(item.sourceTitle.replace(/（\d{4}-\d{2}-\d{2} 推送）$/, ''))
}));

/**
 * 公众号标题 -> 本站报道 id（若该推送已核读并整理成报道）。
 * 仅当去掉标点后的微信公众号原文标题与 sourceTitle 完全一致才匹配。
 * 不做前缀或包含匹配：同名系列（如“系列旗前讲话”第1、2、3期）不能互相串链。
 */
export function findNewsIdByArchiveTitle(title: string): number | undefined {
  const key = normalizeTitle(title);
  if (key.length < 8) return undefined;
  const hit = normalizedNews.find((item) => item.sourceKey === key);
  return hit?.id;
}

/** 搜狗微信公开检索入口：按标题找原文（用户侧浏览器可访问）。 */
export function sogouSearchUrl(title: string) {
  return `https://weixin.sogou.com/weixin?type=2&query=${encodeURIComponent(title)}`;
}
