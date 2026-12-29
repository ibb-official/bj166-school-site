#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""校验 school-finance.json 的内部加和关系与页码有效性。"""
import json
import os
import sys
from decimal import Decimal

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
D = json.load(open(os.path.join(ROOT, 'src/data/school-finance.json'), encoding='utf-8'))


def dec(s):
    return Decimal(str(s).replace(',', ''))


errs, warns, checks = [], [], 0


def chk(cond, msg):
    global checks
    checks += 1
    if not cond:
        errs.append(msg)


def close(a, b, tol=Decimal('0.02')):
    return abs(dec(a) - dec(b)) <= tol


for s in D['schools']:
    sid = s['id']
    pagecount = {(d['kind'], d['year']): d['pageCount'] for d in s['documents']}

    for r in s['budgets']:
        y = r['year']
        tag = '%s B%d' % (sid, y)
        # 页码有效
        for k, v in r['refs'].items():
            if v is None:
                continue
            chk(isinstance(v, int) and 1 <= v <= pagecount[('budget', y)],
                '%s refs.%s=%s 超出页数 %d' % (tag, k, v, pagecount[('budget', y)]))
        # 基本 + 项目 = 合计
        if r.get('basic') and r.get('project') and r.get('total'):
            chk(close(dec(r['basic']) + dec(r['project']), r['total']),
                '%s 基本+项目≠合计 %s+%s vs %s' % (tag, r['basic'], r['project'], r['total']))
        # 功能分类合计 = 支出合计
        f = r.get('function') or {}
        if len(f) >= 4 and r.get('total'):
            chk(close(sum(dec(v) for v in f.values()), r['total']),
                '%s 功能分类合计≠支出合计 %s vs %s' % (tag, sum(dec(v) for v in f.values()), r['total']))
        elif f:
            warns.append('%s 功能分类只有 %d 项' % (tag, len(f)))
        # 人员 + 公用 = 财政基本
        if r.get('personnel') and r.get('public') and r.get('fiscalBasic'):
            chk(close(dec(r['personnel']) + dec(r['public']), r['fiscalBasic']),
                '%s 人员+公用≠财政基本' % tag)
        # 财政基本 + 财政项目 = 财政拨款支出
        if r.get('fiscalBasic') and r.get('fiscalProject') and r.get('fiscalExpend'):
            chk(close(dec(r['fiscalBasic']) + dec(r['fiscalProject']), r['fiscalExpend']),
                '%s 财政基本+项目≠财政拨款支出' % tag)
        if not r.get('personnel'):
            warns.append('%s 缺人员经费' % tag)
        if not r.get('threePublic'):
            warns.append('%s 缺三公' % tag)

    for r in s['finals']:
        y = r['year']
        tag = '%s D%d' % (sid, y)
        for k, v in r['refs'].items():
            if v is None:
                continue
            chk(isinstance(v, int) and 1 <= v <= pagecount[('final', y)],
                '%s refs.%s=%s 超出页数 %d' % (tag, k, v, pagecount[('final', y)]))
        if r.get('basic') and r.get('project') and r.get('expend'):
            # 二中等单位有经营支出/上缴上级/对附属补助，一并计入
            lhs = dec(r['basic']) + dec(r['project']) + (dec(r['otherExpend']) if r.get('otherExpend') else Decimal('0'))
            chk(close(lhs, r['expend']),
                '%s 基本+项目+其他≠支出 %s vs %s' % (tag, lhs, r['expend']))
        f = r.get('function') or {}
        # 景山 2024/2025 有「其他支出」（彩票公益金），东直门 2025 有「城乡社区支出」
        if len(f) >= 4 and r.get('expend'):
            chk(close(sum(dec(v) for v in f.values()), r['expend']),
                '%s 功能分类合计≠支出 %s vs %s' % (tag, sum(dec(v) for v in f.values()), r['expend']))
        elif f:
            warns.append('%s 功能分类只有 %d 项' % (tag, len(f)))
        if r.get('personnel') and r.get('public') and r.get('fiscalBasic'):
            chk(close(dec(r['personnel']) + dec(r['public']), r['fiscalBasic']),
                '%s 人员+公用≠财政基本 %s+%s vs %s' % (tag, r['personnel'], r['public'], r['fiscalBasic']))
        if not r.get('personnel'):
            warns.append('%s 缺人员经费' % tag)
        if not r.get('threePublic'):
            warns.append('%s 缺三公' % tag)
        p = r.get('procurement') or {}
        if p.get('procTotal') and p.get('procGoods') is not None:
            tot = sum(dec(p.get(k, '0')) for k in ('procGoods', 'procWorks', 'procServices'))
            chk(close(tot, p['procTotal']), '%s 采购分项≠合计 %s vs %s' % (tag, tot, p['procTotal']))
        if r.get('income') and r.get('expend') and r.get('grandTotal'):
            pass  # 收支配平关系含结转，不做断言

print('校验项 %d' % checks)
print('错误 %d' % len(errs))
for e in errs:
    print('  ✗', e)
print('提示 %d' % len(warns))
for w in warns:
    print('  ·', w)
sys.exit(1 if errs else 0)
