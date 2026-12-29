import Link from '@/components/Link';
import PageLayout from '@/components/PageLayout';
import AccountUpdates from '@/components/AccountUpdates';
import { contentCheckedAt, photosCheckedAt, reportPhotos, sortedNews } from '@/data/news';
import { accountUpdates, policySources, schoolAccount, schoolMap } from '@/data/sources';
import { historySources } from '@/data/history';

export const metadata = {
  title: '资料来源',
  description: '公开报道原文、政府文件、真实配图出处及学校认证公众号近期推送标题。'
};

export default function SourcesPage() {
  return (
    <PageLayout title="资料来源" english="PUBLIC SOURCES">
      <p className="noindent">本次资料核对日期：<strong>{contentCheckedAt}</strong>。报道摘要保留原文标题、发布者、发布日期和来源链接；部分原文需在媒体客户端打开。</p>
      <h3 className="block-t">学校基本资料</h3>
      <ul className="source-directory">
        <li><a href={schoolMap.url} target="_blank" rel="noreferrer">{schoolMap.publisher}：{schoolMap.title} ↗</a><span>{schoolMap.date} · 名称、创办日期和学校类型。</span></li>
        <li><Link href="/news/12">东城区政府：学校2026年部门预算</Link><span>2026-02-12 · 单位职责、学校性质与机构情况。</span></li>
        <li><Link href="/news/13">东教印象：2026年“1+3”培养实验学校简介</Link><span>2026-07-20 · 创办年份、历史名称、校训及课程介绍。</span></li>
      </ul>

      <h3 className="block-t" id="finance">财政公开资料</h3>
      <ul className="source-directory">
        <li><Link href="/finance">六校经费公开总览与60份原文索引</Link><span>资料核对：2026-12-29 · 166、二中、景山、东直门、171、五中；每校5份年初预算与5份年度决算 PDF，附政府发布页及物理页码。</span></li>
        <li><Link href="/finance/166#sources">166中学2022—2026年初预算与2021—2025年度决算专项复核</Link><span>166专项核对：2026-11-14 · 10份主校文件，另含政府采购、三公经费与历年原文差异登记；附属小学未合并。</span></li>
      </ul>

      <h3 className="block-t" id="history">校史与艺术团资料</h3>
      <ul className="source-directory">
        {historySources.map((item) => <li key={item.key}>{item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.title} ↗</a> : <span>{item.title}</span>}<span>{item.publisher}{item.note ? ` · ${item.note}` : ''}</span></li>)}
      </ul>
      <p className="noindent small-note">整理结果见<Link href="/history">校史沿革</Link>与<Link href="/culture#arts">艺术团档案</Link>。</p>

      <h3 className="block-t" id="wechat">学校微信公众号</h3>
      <AccountUpdates />
      <p className="noindent small-note">账号简介：{schoolAccount.introduction} 目录覆盖{schoolAccount.historyFrom.replace('-', '年')}至今，保留{accountUpdates.length}条历史推送标题。完整年份与月份目录见<Link href="/wechat">公众号档案</Link>。2026年条目据微信历史目录核对，历年条目标题与推送日期据公开索引补充；其中已核读正文的推送整理为新闻中心条目。附属校尉胡同小学公众号另有13条标题目录，与本校账号分开维护。</p>
      <p className="noindent small-note">公众号原文为分享链接，可能随时间失效；失效时可按账号名称与推送标题在微信内检索。仅取到标题的推送不制作未经核验的文章链接或二维码。</p>
      <p className="noindent">另有可公开阅读的学校公众号转载：<Link href="/news/9">“美境行动”全国特等奖报道</Link>，可由转载页阅读相关信息。</p>

      <h3 className="block-t">报道与公开文件原文（{sortedNews.length}条）</h3>
      <ul className="source-directory">
        {sortedNews.map((item) => (
          <li key={item.id}>
            {item.sourceOffline
              ? <span>{item.sourceTitle}（原文分享链接未保存或已失效，可按标题在微信内检索）</span>
              : <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.sourceTitle} ↗</a>}
            <span>{item.source} · {item.date} · {item.category}</span>
            <Link className="read-link" href={`/news/${item.id}`}>本站事实摘要</Link>
          </li>
        ))}
      </ul>

      <h3 className="block-t">教育政策文件</h3>
      <ul className="source-directory">
        {policySources.map((item) => <li key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.title} ↗</a><span>{item.publisher} · {item.date}</span></li>)}
      </ul>

      <h3 className="block-t">图片来源</h3>
      <p>本次展示的{reportPhotos.length}幅报道配图均取自对应原文，保留原始画幅与水印。图片资料核对：{photosCheckedAt}。设计模型与历史活动分别说明，可在<Link href="/photos">校园影像</Link>集中查阅。</p>
      <ul className="source-directory">
        {reportPhotos.map(({ article, photo }) => <li key={photo.src}><Link href={`/news/${article.id}`}>{photo.caption}</Link><span>{photo.credit}</span><a className="read-link" href={photo.originalUrl} target="_blank" rel="noreferrer">原始图片或刊载文件 ↗</a></li>)}
      </ul>
      <p className="noindent small-note">校徽使用既有项目图片，仅用于学校资料识别；报道及图片版权归相应权利人。</p>
    </PageLayout>
  );
}
