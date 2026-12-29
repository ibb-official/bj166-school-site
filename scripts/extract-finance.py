#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""用 pdfplumber 按表格线解析 60 份政府 PDF，生成 school-finance.json。

流程：
  1. fetch：下载 PDF 到 /tmp/finall
  2. tables：用 pdfplumber 逐页抽取表格 + 文本，缓存到 /tmp/fintab/<base>.json
  3. build：读取缓存，生成 src/data/school-finance.json

原则：金额照录原表字符串；每个金额带物理页码；找不到留 null，绝不猜。
"""
import json
import os
import re
import subprocess
import sys
from decimal import Decimal

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
PDF_DIR = '/tmp/finall'
TAB_DIR = '/tmp/fintab'
OUT = os.path.join(ROOT, 'src', 'data', 'school-finance.json')

NUMRE = re.compile(r'-?[\d,]+\.\d+')


def dec(s):
    return Decimal(str(s).replace(',', ''))


def cells(row):
    return [(c or '').replace('\n', '').replace('\u3000', ' ').strip() for c in row]


def nums(s):
    return NUMRE.findall(s or '')


# ───────────────────────── 步骤 1：下载 ─────────────────────────

def fetch():
    old = json.load(open(OUT, encoding='utf-8'))
    os.makedirs(PDF_DIR, exist_ok=True)
    jobs = []
    for s in old['schools']:
        for d in s['documents']:
            base = '%s_%s_%d' % (s['id'], d['kind'], d['year'])
            jobs.append((base, d['pdfUrl']))
    todo = [(b, u) for b, u in jobs if not os.path.exists(os.path.join(PDF_DIR, b + '.pdf'))]
    print('需下载 %d / %d' % (len(todo), len(jobs)))
    if todo:
        with open('/tmp/_urls.txt', 'w') as f:
            for b, u in todo:
                f.write('%s %s\n' % (b, u))
        subprocess.run(
            "awk '{print $1\" \"$2}' /tmp/_urls.txt | xargs -P 6 -n 2 sh -c "
            "'curl -s --max-time 180 \"$1\" -o \"" + PDF_DIR + "/$0.pdf\"'",
            shell=True, check=False)


# ───────────────────────── 步骤 2：抽表 ─────────────────────────

def tables():
    import pdfplumber
    os.makedirs(TAB_DIR, exist_ok=True)
    files = sorted(f for f in os.listdir(PDF_DIR) if f.endswith('.pdf'))
    for i, f in enumerate(files, 1):
        base = f[:-4]
        dst = os.path.join(TAB_DIR, base + '.json')
        if os.path.exists(dst):
            continue
        out = {'pages': []}
        try:
            with pdfplumber.open(os.path.join(PDF_DIR, f)) as pdf:
                for pi, pg in enumerate(pdf.pages, 1):
                    try:
                        tabs = pg.extract_tables()
                    except Exception:
                        tabs = []
                    try:
                        text = pg.extract_text() or ''
                    except Exception:
                        text = ''
                    out['pages'].append({'n': pi, 'tables': tabs, 'text': text})
        except Exception as e:
            print('  ! %s 打不开：%s' % (base, e))
            continue
        json.dump(out, open(dst, 'w', encoding='utf-8'), ensure_ascii=False)
        if i % 10 == 0:
            print('  抽表 %d/%d' % (i, len(files)))
    print('表格缓存完成')


# ───────────────────────── 表格定位 ─────────────────────────

def load_tab(base):
    p = os.path.join(TAB_DIR, base + '.json')
    if not os.path.exists(p):
        return None
    return json.load(open(p, encoding='utf-8'))


def find_table(tab, pats, lo=3, need=None, full=False):
    """返回首个标题匹配、且行数够用的 (页码, 表格)。

    full=True 时扫描整张表（合计行常在表尾），否则只看前 8 行（表头）。
    """
    for pg in tab['pages']:
        if pg['n'] < lo:
            continue
        for t in pg['tables']:
            rows = t if full else t[:8]
            flat = ' '.join(' '.join(cells(r)) for r in rows)
            if any(re.search(p, flat) for p in pats):
                if need is None or need(t):
                    return pg['n'], t
    return None, None


def row_of(table, pat):
    """返回首个标签匹配且带数字的行（表头里的「合计」不带数字，要跳过）。"""
    for r in table:
        cs = cells(r)
        if re.search(pat, ' '.join(cs)) and cellnums(cs):
            return cs
    return None


def to_wan(value, unit):
    """三公表单位是「元」时换算成万元，其余原样返回。"""
    if not value:
        return None
    if unit == '元':
        return format(dec(value) / Decimal('10000'), 'f')
    return value


def cellnums(cs):
    return [x for c in cs for x in nums(c)]


# ───────────────────────── 预算 ─────────────────────────

def build_budget(tab):
    r = {}
    refs = {}

    # 收支总表（左右两栏，合计行在表尾）
    n, t = find_table(tab, [r'本年收入合计.*本年支出合计', r'收支总表'], full=True)
    refs['balance'] = n
    if t:
        for row in t:
            cs = cells(row)
            for i, c in enumerate(cs):
                if not c:
                    continue
                val = cs[i + 1] if i + 1 < len(cs) else ''
                if not nums(val):
                    # 右栏可能在同一行的后半段
                    continue
                if '本年收入合计' in c:
                    r['income'] = val
                elif '本年支出合计' in c:
                    r['total'] = val
                elif '上年结转结余' in c:
                    r['carry'] = val
                elif '一般公共预算拨款收入' in c:
                    r['fiscalIncome'] = val
                elif '财政专户管理资金收入' in c:
                    r['specialAccount'] = val
                elif '事业收入' in c:
                    r['businessIncome'] = val
                elif '上级补助收入' in c:
                    r['upperSubsidy'] = val
                elif c.endswith('其他收入'):
                    r['otherIncome'] = val
                elif '事业单位经营收入' in c:
                    r['operatingIncome'] = val
                elif c == '五、教育支出' or '教育支出' in c and c.startswith('五'):
                    r['edu'] = val
                elif '社会保障和就业支出' in c:
                    r['social'] = val
                elif '卫生健康支出' in c:
                    r['health'] = val
                elif '住房保障支出' in c:
                    r['housing'] = val
                elif re.search(r'[一二三四五六七八九十]+、其他支出$', c):
                    r['otherFunction'] = val

    # 支出预算总表
    n, t = find_table(tab, [r'支出预算总表', r'部门支出经济分类科目.*基本支出.*项目支出'], full=True)
    refs['expend'] = n
    if t:
        row = row_of(t, r'^\s*合\s*计\s*$') or row_of(t, r'合\s*计')
        if row:
            v = cellnums(row)
            if len(v) >= 3:
                r['total'], r['basic'], r['project'] = v[0], v[1], v[2]

    # 一般公共预算财政拨款支出表：合计/基本小计/人员/公用/项目
    n, t = find_table(tab, [r'人员经费.*公用经费.*项目支出', r'基本支出.*人员经费.*公用经费'], full=True)
    refs['fiscalExpend'] = n
    if t:
        row = row_of(t, r'合\s*计')
        if row:
            v = cellnums(row)
            if len(v) >= 5:
                r['fiscalTotal'] = v[0]
                r['fiscalBasic'] = v[1]
                r['personnel'] = v[2]
                r['public'] = v[3]
                r['fiscalProject'] = v[4]
            elif len(v) == 4:
                r['fiscalTotal'], r['fiscalBasic'], r['personnel'], r['public'] = v
                r['fiscalProject'] = None

    # 基本支出表（人员/公用）
    n, t = find_table(tab, [r'人员经费.*公用经费'], full=True)
    refs['fiscalBasic'] = n
    if t and 'personnel' not in r:
        row = row_of(t, r'合\s*计')
        if row:
            v = cellnums(row)
            if len(v) >= 3:
                r['fiscalBasic'] = v[0]
                r['personnel'] = v[1]
                r['public'] = v[2]

    # 政府采购预算明细表
    n, t = find_table(tab, [r'政府采购预算明细表', r'采购类别'], full=True)
    refs['procure'] = n
    if t:
        for row in t:
            cs = cells(row)
            joined = ' '.join(cs)
            v = cellnums(cs)
            if not v:
                continue
            if re.search(r'合\s*计', joined):
                r['procTotal'] = v[0]
            elif re.search(r'货物', joined):
                r['procGoods'] = v[-1]
            elif re.search(r'工程', joined):
                r['procWorks'] = v[-1]
            elif re.search(r'服务', joined):
                r['procServices'] = v[-1]

    # 三公经费预算表。注意 2025 年该表单位是「元」，其余年份是「万元」。
    n, t = find_table(tab, [r'三公.*经费.*支出表', r'“三公”经费'], full=True)
    refs['three'] = n
    if t:
        flat = ' '.join(' '.join(cells(x)) for x in t)
        unit = '元' if re.search(r'金额单位[：:]\s*元', flat) else '万元'
        for row in t:
            cs = cells(row)
            v = cellnums(cs)
            if len(v) >= 2 and re.match(r'\s*20\d\d', ' '.join(cs)):
                r['threeTotal'] = v[0]
                r['threeVehicle'] = v[-1]
                r['threeUnit'] = unit
                break
        if 'threeTotal' not in r:
            if '本表无数据' in flat:
                r['threeTotal'] = '0.00'
                r['threeUnit'] = unit

    r['refs'] = refs
    return r


def build_budget_text(tab):
    """预算说明段：政府采购情况、国有资源。"""
    r = {}
    for pg in tab['pages']:
        t = pg['text'].replace('\u3000', ' ')
        if '国有资源占有使用情况' in t or ('共有车辆' in t and '大型设备' in t):
            m = re.search(r'共有车辆\s*(\d+)\s*辆', t)
            if m:
                r['vehicles'] = m.group(1)
            m = re.search(r'单位价值\s*200\s*万元以[上内]大型设备\s*(\d+)\s*台', t)
            if m:
                r['bigEquipment'] = m.group(1)
                r['bigEquipmentBasis'] = '200万元以上'
            r['assetsPage'] = pg['n']
            break
    for pg in tab['pages']:
        t = pg['text'].replace('\u3000', ' ')
        if '政府采购情况' in t and '政府采购总额' in t:
            m = re.search(r'政府采购总额\s*([\d,]+\.?\d*)\s*万元', t)
            if m:
                r['procNoteTotal'] = m.group(1)
            r['procureNotePage'] = pg['n']
            break
    return r


def build_budget_projects(tab):
    """项目支出绩效表：按表格列解析，不用文本正则。

    表结构：单位名称 | 项目名称 | 项目总额 | 财政资金 | 其他资金 | 绩效目标 | 一级 | 二级 | 三级 | 性质 | 值 | 单位 | 方向
    项目名在第 2 列；指标行只有后段列有值。
    """
    items = []
    for pg in tab['pages']:
        for t in pg['tables']:
            flat = ' '.join(' '.join(cells(r)) for r in t[:4])
            if '项目支出绩效表' not in flat:
                continue
            # 找表头行，定位「项目名称」「三级指标」「本年绩效指标值」「绩效度量单位」列
            header = None
            for r in t:
                cs = cells(r)
                if '项目名称' in cs and ('三级指标' in cs or '二级指标' in cs):
                    header = cs
                    break
            if not header:
                continue
            def col(name):
                return header.index(name) if name in header else None
            cname = col('项目名称')
            cthird = col('三级指标')
            cval = col('本年绩效指标值')
            cunit = col('绩效度量单位')
            cdir = col('指标方向性')
            if cname is None:
                continue
            cur = None
            for r in t:
                cs = cells(r)
                if len(cs) <= cname:
                    continue
                raw = cs[cname].replace('\n', '').strip()
                if raw and ('-064' in raw or re.search(r'\d{4}年[一-龥]+经费', raw)):
                    m = re.search(r'(\d{4}年[一-龥]+?经费)', raw)
                    cur = {'name': m.group(1) if m else raw, 'page': pg['n'], 'raw': raw}
                    # 金额在项目总额或财政资金列
                    for c in ('项目总额', '财政资金'):
                        ci = col(c)
                        if ci is not None and ci < len(cs) and nums(cs[ci]):
                            cur['amount'] = nums(cs[ci])[0]
                            break
                    items.append(cur)
                    continue
                if cur is None or cthird is None or cthird >= len(cs):
                    continue
                label = cs[cthird].replace('\n', '')
                if not label:
                    continue
                value = cs[cval].replace('\n', '') if cval is not None and cval < len(cs) else ''
                unit = cs[cunit].replace('\n', '') if cunit is not None and cunit < len(cs) else ''
                direction = cs[cdir].replace('\n', '') if cdir is not None and cdir < len(cs) else ''
                if not value:
                    continue
                # 「就餐率」是百分比不是人数，必须先排除
                if '率' in label or '%' in unit:
                    if '满意度' in label:
                        cur['satisfaction'] = value
                    continue
                if '人数' in label or '就餐' in label:
                    cur['people'] = value
                elif '每日标准' in label or '人均标准' in label or '人均单位成本' in label:
                    cur['dailyRate'] = value
                elif '天数' in label or '全年提供' in label:
                    cur['days'] = value
                elif '满意度' in label:
                    cur['satisfaction'] = value
                elif '成本' in label or '控制预算' in label or '控制数' in label:
                    cur['costCap'] = value
                    cur['costCapUnit'] = unit
    return items


# ───────────────────────── 决算 ─────────────────────────

def build_final(tab, old_format):
    r = {}
    refs = {}

    # 收入支出决算总表（合计行在表尾，需全文扫描）
    n, t = find_table(tab, [r'本年收入合计.*本年支出合计', r'收入支出决算总表'], full=True)
    refs['balance'] = n
    if t:
        for row in t:
            cs = cells(row)
            for i, c in enumerate(cs):
                if not c:
                    continue
                tail = cs[i + 1:] if i + 1 < len(cs) else []
                vals = [x for x in tail if nums(x)]
                if not vals:
                    continue
                last = vals[-1]
                if '本年收入合计' in c:
                    r['income'] = last
                    if len(vals) >= 2:
                        r['incomeBudget'] = vals[-2]
                elif '本年支出合计' in c:
                    r['expend'] = last
                    if len(vals) >= 2:
                        r['expendBudget'] = vals[-2]
                elif c == '总计':
                    r['grandTotal'] = last
                elif '年初结转和结余' in c:
                    r['beginCarry'] = last
                elif '年末结转和结余' in c:
                    r['endCarry'] = last
                elif '一般公共预算财政拨款收入' in c or c.startswith('一、一般公共预算财政拨款'):
                    r['fiscalIncome'] = last
                elif '上级补助收入' in c:
                    r['upperSubsidy'] = last
                elif '事业收入' in c:
                    r['businessIncome'] = last
                elif '经营收入' in c:
                    r['operatingIncome'] = last
                elif c.endswith('其他收入'):
                    r['otherIncome'] = last
                elif '教育支出' in c:
                    r['edu'] = last
                elif '社会保障和就业支出' in c:
                    r['social'] = last
                elif '卫生健康支出' in c:
                    r['health'] = last
                elif '住房保障支出' in c:
                    r['housing'] = last

    # 收入决算表（合计行在表尾）
    n, t = find_table(tab, [r'本年收入合计.*财政拨款收入'], full=True)
    refs['income'] = n
    if t:
        row = row_of(t, r'^\s*合计\s*$') or row_of(t, r'合计')
        if row:
            v = cellnums(row)
            if v:
                r['income'] = v[0]
                if len(v) > 1:
                    r['fiscalIncome'] = v[1]
                if len(v) > 2:
                    r['upperSubsidy'] = v[2]
                if len(v) > 3:
                    r['businessIncome'] = v[3]
                if len(v) > 4:
                    r['operatingIncome'] = v[4]
                if len(v) > 6:
                    r['otherIncome'] = v[6]

    # 支出决算表（合计行在表尾）
    n, t = find_table(tab, [r'本年支出合计.*基本支出.*项目支出'], full=True)
    refs['expend'] = n
    if t:
        row = row_of(t, r'^\s*合计\s*$') or row_of(t, r'合计')
        if row:
            v = cellnums(row)
            if len(v) >= 3:
                r['expend'], r['basic'], r['project'] = v[0], v[1], v[2]
            elif v:
                r['expend'] = v[0]
            # 二中这类有经营支出的单位：合计 = 基本 + 项目 + 经营 + 上缴 + 补助
            if len(v) > 3:
                r['otherExpend'] = format(sum(dec(x) for x in v[3:]), 'f')
        # 学段细分 + 支出决算表里的功能分类（比总表更全，含「其他支出」）
        for row in t:
            cs = cells(row)
            if len(cs) < 5:
                continue
            name = cs[3] if len(cs) > 3 else ''
            v = cellnums(cs)
            if not v:
                continue
            if name in ('小学教育', '初中教育', '高中教育', '其他普通教育支出', '成人高等教育',
                        '其他教育费附加安排的支出'):
                r.setdefault('byStage', {})[name] = {'total': v[0],
                                                    'basic': v[1] if len(v) > 1 else None,
                                                    'project': v[2] if len(v) > 2 else None}
            elif re.match(r'^\d{3}$', cs[0] or '') and name:
                # 按科目编码通配：205 教育 / 208 社保就业 / 210 卫生健康 / 221 住房保障 / 其余归「其他」
                key = {'205': 'edu', '208': 'social', '210': 'health', '221': 'housing'}.get(cs[0])
                if key:
                    r[key] = v[0]
                elif name not in ('普通教育', '行政事业单位养老支出', '行政事业单位医疗', '住房改革支出'):
                    r['otherFunction'] = format(
                        (dec(r['otherFunction']) if r.get('otherFunction') else Decimal('0')) + dec(v[0]), 'f')

    # 一般公共预算财政拨款支出决算表
    n, t = find_table(tab, [r'一般公共预算财政拨款支出决算表'], full=True)
    refs['fiscalExpend'] = n
    if t:
        row = row_of(t, r'^\s*合计\s*$') or row_of(t, r'合计')
        if row:
            v = cellnums(row)
            if len(v) >= 3:
                r['fiscalExpend'], r['fiscalBasic'], r['fiscalProject'] = v[0], v[1], v[2]
            elif v:
                r['fiscalExpend'] = v[0]
        for row in t:
            cs = cells(row)
            if len(cs) < 5:
                continue
            name = cs[3] if len(cs) > 3 else ''
            v = cellnums(cs)
            if not v or not name:
                continue
            if name in ('教育支出', '社会保障和就业支出', '卫生健康支出', '住房保障支出'):
                r.setdefault('fiscalByFunction', {})[name] = v[0]

    # 基本支出（人员/公用）
    n, t = find_table(tab, [r'人员经费合计', r'人员经费支出合计', r'公用经费'], full=True)
    refs['fiscalBasic'] = n
    if t:
        for row in t:
            cs = cells(row)
            joined = ' '.join(cs)
            v = cellnums(cs)
            if not v:
                continue
            if '人员经费合计' in joined or '人员经费支出合计' in joined:
                r['personnel'] = v[0]
            if '公用经费合计' in joined or '公用经费支出合计' in joined:
                r['public'] = v[-1]
        # 新版式：三栏并排，人员经费合计与公用经费合计同行
        if 'public' not in r:
            for row in t:
                cs = cells(row)
                joined = ' '.join(cs)
                if '人员经费合计' in joined and '公用经费合计' in joined:
                    if '人员经费合计' in cs:
                        i = cs.index('人员经费合计')
                        pv = [x for x in cs[i + 1:] if nums(x)]
                        if pv:
                            r['personnel'] = pv[0]
                    if '公用经费合计' in cs:
                        j = cs.index('公用经费合计')
                        qv = [x for x in cs[j + 1:] if nums(x)]
                        if qv:
                            r['public'] = qv[-1]

    # 三公表
    n, t = find_table(tab, [r'三公.*经费.*决算表', r'“三公”经费', r'"三公"经费'], full=True)
    refs['three'] = n
    if t:
        for row in t:
            cs = cells(row)
            joined = ' '.join(cs)
            v = cellnums(cs)
            if not v:
                continue
            if re.search(r'20\d\d\s*年?预算', joined):
                r['threeBudget'] = v[0]
            elif re.search(r'20\d\d\s*年?决算', joined):
                r['threeActual'] = v[0]
                if len(v) >= 2:
                    r['threeVehicleActual'] = v[-1]

    # 政府采购情况表（合计行在表尾）
    n, t = find_table(tab, [r'政府采购情况表', r'政府采购支出合计', r'政府采购支出信息'], full=True)
    refs['procure'] = n
    if t:
        for row in t:
            cs = cells(row)
            joined = ' '.join(cs)
            v = cellnums(cs)
            if not v:
                continue
            # 2021/2022 老版式用半角括号且空格为 0 的项留空
            if '政府采购支出合计' in joined:
                r['procTotal'] = v[0]
            elif '货物支出' in joined:
                r['procGoods'] = v[0]
            elif '工程支出' in joined:
                r['procWorks'] = v[0]
            elif '服务支出' in joined:
                r['procServices'] = v[0]
            elif '小微企业合同金额' in joined:
                r['procMicro'] = v[0]
            elif '中小企业合同金额' in joined:
                r['procSme'] = v[0]

    r['refs'] = refs
    return r


def build_final_text(tab):
    """决算说明段：单位基本情况、国有资产、绩效评价、三公说明、采购说明、教育支出完成率。"""
    r = {}
    pages = [(p['n'], (p['text'] or '').replace('\u3000', ' ')) for p in tab['pages']]

    def joined(i):
        return re.sub(r'\s+', '', pages[i][1])

    # 单位基本情况
    for i, (n, t) in enumerate(pages):
        if n <= 2:
            continue
        j = joined(i)
        if '单位基本情况' not in j and '机构设置' not in j:
            continue
        if not re.search(r'(学生|教职工|在职|校址|内设机构|完全中学|事业单位)', j):
            continue
        m = re.search(r'学生(?:人数)?\s*(\d{3,5})\s*人', j)
        if m:
            r['students'] = m.group(1)
        m = re.search(r'编制教职工\s*(\d{2,4})\s*人', j)
        if m:
            r['staff'] = m.group(1)
            r['staffBasis'] = '编制教职工'
        if 'staff' not in r:
            m = re.search(r'实有在职\s*(\d{2,4})\s*人', j)
            if m:
                r['staff'] = m.group(1)
                r['staffBasis'] = '实有在职'
        m = re.search(r'退休\s*(\d{2,4})\s*人', j)
        if m:
            r['retired'] = m.group(1)
        m = re.search(r'离休\s*(\d{1,3})\s*人', j)
        if m:
            r['cadres'] = m.group(1)
        m = re.search(r'(\d+)\s*处校址', j)
        if m:
            r['sites'] = m.group(1)
        m = re.search(r'共有\s*(\d+)\s*个内设机构', j)
        if m:
            r['departments'] = m.group(1)
        if '完全中学' in j:
            r['schoolType'] = '完全中学'
        elif '培养合格的小学生、中学生' in j or '培养合格的中小学生' in j:
            r['schoolType'] = '九年一贯'
        elif '高中' in j and '初中' not in j:
            r['schoolType'] = '高级中学'
        r['profilePage'] = n
        break

    # 国有资产
    for i, (n, t) in enumerate(pages):
        if n <= 2:
            continue
        j = joined(i)
        if '国有资产占用情况' not in j:
            continue
        m = re.search(r'共有车辆\s*(\d+)\s*[台辆]', j)
        if m:
            r['vehicles'] = m.group(1)
        m = re.search(r'单位价值\s*(\d+)\s*万元（含）以上的设备\s*(\d+)\s*台', j)
        if m:
            r['bigEquipment'] = m.group(2)
            r['bigEquipmentBasis'] = m.group(1) + '万元（含）以上'
        m = re.search(r'固定资产总额\s*([\d,]+\.\d+)\s*万元', j)
        if m:
            r['fixedAssets'] = m.group(1)
        r['assetsPage'] = n
        break

    # 绩效评价
    for i, (n, t) in enumerate(pages):
        if n <= 2:
            continue
        j = joined(i)
        if '绩效评价' not in j:
            continue
        m = re.search(r'评价项目\s*(\d+)\s*个', j)
        if m:
            r['perfProjects'] = m.group(1)
        m = re.search(r'涉及金额\s*([\d,]+\.\d+)\s*万元', j)
        if m:
            r['perfAmount'] = m.group(1)
        m = re.search(r'优秀[（(][^）)]*）的?项目\s*(\d+)\s*个', j)
        if m:
            r['perfExcellent'] = m.group(1)
        if 'perfProjects' in r:
            r['perfPage'] = n
            break

    # 三公说明
    for i, (n, t) in enumerate(pages):
        if n <= 2:
            continue
        j = joined(i)
        if '三公' not in j or '决算情况' not in j:
            continue
        m = re.search(r'决算数\s*([\d,]+\.\d+)\s*万元[，,]比年初预算数\s*([\d,]+\.\d+)\s*万元', j)
        if m:
            r['threeActualNote'] = m.group(1)
            r['threeBudgetNote'] = m.group(2)
        m = re.search(r'决算数比年初预算数[^。]*?[，,]主要原因为?([^。]+。)', j)
        if m:
            r['threeReason'] = m.group(1)
        m = re.search(r'公务用车保有量\s*(\d+)\s*辆', j)
        if m:
            r['threeVehicles'] = m.group(1)
        m = re.search(r'因公出国（境）团组\s*(\d+)\s*个[、,]\s*(\d+)\s*人次', j)
        if m:
            r['abroadGroups'] = m.group(1)
            r['abroadPersons'] = m.group(2)
        m = re.search(r'公务接待\s*(\d+)\s*批次', j)
        if m:
            r['receptionBatches'] = m.group(1)
        r['threeNotePage'] = n
        break

    # 采购说明（中小企业占比）
    for i, (n, t) in enumerate(pages):
        if n <= 2:
            continue
        j = joined(i)
        if '政府采购支出情况' not in j:
            continue
        m = re.search(r'授予中小企业合同金额\s*([\d,]+\.\d+)\s*万元[，,]占政府采购支出总额的\s*([\d.]+)%', j)
        if m:
            r['smeAmount'] = m.group(1)
            r['smeShare'] = m.group(2)
        m = re.search(r'授予小微企业合同金额\s*([\d,]+\.\d+)\s*万元[，,]占政府采购支出总额的\s*([\d.]+)%', j)
        if m:
            r['microAmount'] = m.group(1)
            r['microShare'] = m.group(2)
        r['procureNotePage'] = n
        break

    # 教育支出完成率（文件自述）
    for i, (n, t) in enumerate(pages):
        if n <= 2:
            continue
        j = joined(i)
        if '完成年初预算的' not in j or '教育支出' not in j:
            continue
        # 原文写法多样：「教育支出”（类）」「“教育支出”(类)」，括号与引号都可能是半角
        m = re.search(r'教育支出[”"\']?[（(]类[）)]20\d\d年度年初预算\s*([\d,]+\.\d+)\s*万元[，,]20\d\d年度决算\s*([\d,]+\.\d+)\s*万元[，,]完成年初预算的\s*([\d.]+)%', j)
        if m:
            r['eduBudget'] = m.group(1)
            r['eduActual'] = m.group(2)
            r['eduCompletion'] = m.group(3)
            seg = j[j.find('完成年初预算的'):j.find('完成年初预算的') + 200]
            m2 = re.search(r'主要原因[：:]([^。]+。)', seg)
            if m2:
                r['eduReason'] = m2.group(1)
            r['eduNotePage'] = n
            break

    return r


# ───────────────────────── 步骤 3：组装 ─────────────────────────

def build():
    old = json.load(open(OUT, encoding='utf-8'))
    notes_path = os.path.join(ROOT, 'src', 'data', 'finance-notes.json')
    notes = json.load(open(notes_path, encoding='utf-8'))['notes']
    out = {'meta': dict(old['meta']), 'schools': [], 'documents': old['documents'], 'notes': notes}
    out['meta']['checkedAt'] = '2026-12-29'
    problems = []

    for school in old['schools']:
        sid = school['id']
        ns = {k: school[k] for k in ('id', 'name', 'shortName', 'unitKind')}
        ns['budgets'] = []
        ns['finals'] = []
        ns['documents'] = school['documents']

        for row in school['budgets']:
            year = row['year']
            base = '%s_budget_%d' % (sid, year)
            tab = load_tab(base)
            if not tab:
                problems.append('%s 缺表格缓存' % base)
                ns['budgets'].append(row)
                continue
            d = build_budget(tab)
            txt = build_budget_text(tab)
            projects = build_budget_projects(tab)
            refs = d.pop('refs')
            # 与旧数据交叉核对
            for key in ('total', 'basic', 'project', 'income'):
                if key in d and row.get(key) and dec(d[key]) != dec(row[key]):
                    problems.append('%s %s 不一致：解析 %s vs 旧 %s' % (base, key, d[key], row[key]))
            ns['budgets'].append({
                'year': year,
                'sourceId': row['sourceId'],
                'income': d.get('income') or row['income'],
                'total': d.get('total') or row.get('total'),
                'basic': d.get('basic') or row['basic'],
                'project': d.get('project') or row['project'],
                'fiscalExpend': d.get('fiscalTotal'),
                'fiscalBasic': d.get('fiscalBasic'),
                'fiscalProject': d.get('fiscalProject'),
                'personnel': d.get('personnel'),
                'public': d.get('public'),
                'carry': d.get('carry'),
                'function': {k: d[k] for k in ('edu', 'social', 'health', 'housing', 'otherFunction') if d.get(k)},
                'incomeSource': {k: d[k] for k in ('fiscalIncome', 'specialAccount', 'businessIncome',
                                                   'upperSubsidy', 'otherIncome', 'operatingIncome') if d.get(k)},
                'procurement': {k: d[k] for k in ('procTotal', 'procGoods', 'procWorks', 'procServices') if d.get(k)},
                'threePublic': to_wan(d.get('threeTotal'), d.get('threeUnit')),
                'threePublicUnit': d.get('threeUnit'),
                'projects': projects,
                'assets': {k: v for k, v in txt.items() if k in ('vehicles', 'bigEquipment', 'bigEquipmentBasis')},
                'refs': {
                    'income': refs.get('balance') or row['refs']['income'],
                    'total': refs.get('balance') or row['refs'].get('total'),
                    'basic': refs.get('expend') or row['refs']['basic'],
                    'project': refs.get('expend') or row['refs']['project'],
                    'fiscalExpend': refs.get('fiscalExpend'),
                    'personnel': refs.get('fiscalBasic'),
                    'procure': refs.get('procure'),
                    'three': refs.get('three'),
                    'assets': txt.get('assetsPage'),
                    'projects': projects[0]['page'] if projects else None,
                },
                'pdfUrl': row['pdfUrl'],
                'publicationUrl': row['publicationUrl'],
            })

        for row in school['finals']:
            year = row['year']
            base = '%s_final_%d' % (sid, year)
            tab = load_tab(base)
            if not tab:
                problems.append('%s 缺表格缓存' % base)
                ns['finals'].append(row)
                continue
            d = build_final(tab, year <= 2022)
            txt = build_final_text(tab)
            refs = d.pop('refs')
            for key in ('income', 'expend', 'basic', 'project'):
                if key in d and row.get(key) and dec(d[key]) != dec(row[key]):
                    problems.append('%s %s 不一致：解析 %s vs 旧 %s' % (base, key, d[key], row[key]))
            ns['finals'].append({
                'year': year,
                'sourceId': row['sourceId'],
                'income': d.get('income') or row['income'],
                'expend': d.get('expend') or row.get('expend'),
                'basic': d.get('basic') or row['basic'],
                'project': d.get('project') or row['project'],
                'fiscalExpend': d.get('fiscalExpend') or row['fiscalExpend'],
                'fiscalIncome': d.get('fiscalIncome'),
                'fiscalBasic': d.get('fiscalBasic'),
                'fiscalProject': d.get('fiscalProject'),
                'personnel': d.get('personnel'),
                'public': d.get('public'),
                'incomeBudget': d.get('incomeBudget'),
                'expendBudget': d.get('expendBudget'),
                'grandTotal': d.get('grandTotal'),
                'beginCarry': d.get('beginCarry'),
                'endCarry': d.get('endCarry'),
                'function': {k: d[k] for k in ('edu', 'social', 'health', 'housing', 'otherFunction') if d.get(k)},
                'incomeSource': {k: d[k] for k in ('fiscalIncome', 'upperSubsidy', 'businessIncome',
                                                   'operatingIncome', 'otherIncome') if d.get(k)},
                'otherExpend': d.get('otherExpend'),
                'byStage': d.get('byStage', {}),
                'fiscalByFunction': d.get('fiscalByFunction', {}),
                'procurement': {k: d[k] for k in ('procTotal', 'procGoods', 'procWorks', 'procServices',
                                                  'procSme', 'procMicro') if d.get(k)},
                'threePublic': d.get('threeActual'),
                'threePublicBudget': d.get('threeBudget'),
                'assets': {k: v for k, v in txt.items()
                           if k in ('vehicles', 'bigEquipment', 'bigEquipmentBasis', 'fixedAssets')},
                'profile': {k: v for k, v in txt.items()
                            if k in ('students', 'staff', 'staffBasis', 'retired', 'cadres', 'sites',
                                     'departments', 'schoolType')},
                'performance': {k: v for k, v in txt.items()
                                if k in ('perfProjects', 'perfAmount', 'perfExcellent')},
                'education': {k: v for k, v in txt.items()
                              if k in ('eduBudget', 'eduActual', 'eduCompletion', 'eduReason')},
                'threeNote': {k: v for k, v in txt.items()
                              if k in ('threeActualNote', 'threeBudgetNote', 'threeReason', 'threeVehicles',
                                       'abroadGroups', 'abroadPersons', 'receptionBatches')},
                'procureNote': {k: v for k, v in txt.items() if k in ('smeAmount', 'smeShare', 'microAmount', 'microShare')},
                'refs': {
                    'income': refs.get('income') or row['refs']['income'],
                    'expend': refs.get('expend') or row['refs'].get('expend'),
                    'basic': refs.get('expend') or row['refs']['basic'],
                    'project': refs.get('expend') or row['refs']['project'],
                    'fiscalExpend': refs.get('fiscalExpend') or row['refs']['fiscalExpend'],
                    'personnel': refs.get('fiscalBasic'),
                    'three': refs.get('three'),
                    'procure': refs.get('procure'),
                    'profile': txt.get('profilePage'),
                    'assets': txt.get('assetsPage'),
                    'performance': txt.get('perfPage'),
                    'education': txt.get('eduNotePage'),
                    'threeNote': txt.get('threeNotePage'),
                    'procureNote': txt.get('procureNotePage'),
                },
                'pdfUrl': row['pdfUrl'],
                'publicationUrl': row['publicationUrl'],
            })
        out['schools'].append(ns)

    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('写入 %s' % OUT)
    print('问题 %d 条' % len(problems))
    for p in problems[:80]:
        print('  -', p)


if __name__ == '__main__':
    step = sys.argv[1] if len(sys.argv) > 1 else 'build'
    if step == 'fetch':
        fetch()
    elif step == 'tables':
        tables()
    else:
        build()
