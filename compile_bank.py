"""Compile one workbook. Never stage workbooks, reports or credentials."""
import argparse
import contextlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

import compile_offline_db as cc

ROOT = Path(__file__).resolve().parent
BANKS = json.loads((ROOT / 'quiz-banks.json').read_text('utf8'))
HEADER = 'ลำดับ|สถานการณ์เคส / ข้อมูลผู้ป่วย|คำถาม|รูปถาม|ตัวเลือก 1|ตัวเลือก 2|ตัวเลือก 3|ตัวเลือก 4|ตัวเลือก 5|เฉลย (ตัวเลข 1-5)|คำอธิบายเฉลย|รูปเฉลย|หัวข้อโรคสภาฯ|หัวข้อย่อย|Product / Clinic|หมายเหตุ|ประเภทข้อสอบ|ปี / เลขชุด|Case ID (รหัสเคส)'.split('|')


def parse(title, values):
    new = HEADER.copy()
    new[1], new[3] = 'รูปแบบ', 'คำตอบสั้น / ถูกผิด'
    new.extend([HEADER[1], HEADER[3]])
    hdr = [str(x).strip() for x in (values[0] if values else [])]
    while hdr and not hdr[-1]:
        hdr.pop()
    mixed = hdr in (new, 'ลำดับข้อ|รูปแบบข้อสอบ|คำถาม|คำตอบสำหรับข้อเขียนสั้นหรือถูก–ผิด|ตัวเลือก 1|ตัวเลือก 2|ตัวเลือก 3|ตัวเลือก 4|ตัวเลือก 5|เฉลยข้อปรนัย (ตัวเลข 1-5)|คำอธิบายเฉลย|ภาพประกอบเฉลย (Answer Image)|หัวข้อหลักตามกรอบเนื้อหา (Topic)|หัวข้อย่อย (Subtopic)|กลุ่มวิชา (Track)|หมายเหตุเพิ่มเติม|ประเภทแหล่งข้อสอบ|ปีการศึกษา / รหัสชุดข้อสอบ|รหัสกลุ่มกรณีศึกษา (Case ID)|สถานการณ์หรือข้อมูลผู้ป่วย|ภาพประกอบโจทย์ (Question Image)'.split('|'))
    if not mixed and hdr != HEADER:
        raise ValueError(f'{title}: invalid header in row 2')
    rows = []
    for i, row in enumerate(values[1:], 3):
        v = [str(x).strip() for x in row] + [''] * (19 - len(row))
        kind = key = ''
        if mixed:
            v += [''] * (21-len(v))
            kind,key = v[1],v[3]
            v[1],v[3] = v[19:21]
            if not any(v[1:]) and (key or kind.lower() not in ('','mcq')):
                raise ValueError(f'{title}:{i}: missing question')
        if not any(v[1:]) or v[2].startswith('[ย้ายไป'):
            continue
        loc = f'{title}::{i}'
        if not v[2] or any(re.search(r'<[a-zA-Z!/]|^(?:javascript:|#REF!|#VALUE!)', x, re.I) for x in v):
            raise ValueError(f'{loc}: check text or image URL')
        for x in (v[3], v[11]):
            if x and not re.fullmatch(r'https://[^\s"<>]+|images/[\w./-]+', x):
                raise ValueError(f'{loc}: use an HTTPS image link')
        with open(os.devnull, 'w') as sink, contextlib.redirect_stdout(sink):
            choices, answer, refs, fields = cc.parse_response(kind, key, v[4:9], ['']*5, v[9], loc)
        if not fields:
            kept = [
                (i + 1, c, refs[i] if i < len(refs) else '')
                for i, c in enumerate(choices)
                if c or (i < len(refs) and refs[i])
            ]
            if len(kept) < 2 or not answer or not any(orig_i == answer for orig_i, _, _ in kept):
                raise ValueError(f'{loc}: check choices and answer')
            answer = next(new_i for new_i, (orig_i, _, _) in enumerate(kept, 1) if orig_i == answer)
            choices = [c for _, c, _ in kept]
            refs = [r for _, _, r in kept]
        q = dict(**fields, id=loc, question=v[2], choices=choices, answer=answer,
                 caseStem=v[1], questionImage=v[3], explanation=v[10],
                 answerImage=v[11], topic=v[12] or 'ไม่ระบุหัวข้อหลัก', track=v[14], subtopic=v[13],
                 examType=v[16], examYear=v[17], caseGroupId=v[18])
        if any(refs):
            q['choiceImages'] = refs
        rows.append(q)
    cc.post_process_cases({title: rows})
    return [{k:v for k,v in q.items() if v or k in ('choices','answer')} for q in rows]


def assert_cloudflare_size(path):
    size = path.stat().st_size
    if size >= cc.CLOUDFLARE_SAFE_FILE_BYTES:
        raise ValueError(f'{path.name} exceeds Cloudflare 24 MiB limit ({size / (1024 * 1024):.2f} MiB)')


def is_system_tab(title):
    t = str(title or '').strip().casefold()
    if not t:
        return True
    if t in {'report_quiz_issues', 'report_admin_audit', 'question history', 'announcements', 'สารบัญ', 'readme', 'template', 'sheet1'}:
        return True
    return t.startswith(('log_', 'report_', 'eval_', 'config_', 'user_', 'community_', 'question_history', 'question history'))


def resolve_course_code(raw_topic, tabs_map):
    text = str(raw_topic or '').strip()
    if not text:
        return None
    cf = text.casefold()
    for code, title in tabs_map.items():
        if cf in (code.casefold(), title.casefold()):
            return code
    for code in tabs_map:
        c_low = code.casefold()
        for sep in (' ', '-', ':', '·', '|'):
            if cf.startswith(c_low + sep):
                return code
    for code, title in tabs_map.items():
        parts = title.split(None, 1)
        if len(parts) == 2 and cf == parts[1].strip().casefold():
            return code
    return None


def compile_sheet(bank, course, check, root=ROOT, *, selected=None, topic=None, subtopic=None):
    config = BANKS[bank]
    all_tabs = config['tabs']
    if selected is not None:
        selected_codes = [k for k in all_tabs if k in selected]
    else:
        course_tokens = [c.strip() for c in str(course or '').split(',') if c.strip()]
        if course_tokens:
            resolved = []
            for tok in course_tokens:
                code = resolve_course_code(tok, all_tabs)
                if code and code not in resolved:
                    resolved.append(code)
            selected_codes = resolved
        else:
            selected_codes = list(all_tabs.keys())
    if not selected_codes:
        raise ValueError('Unknown course. Use a course code or full tab title.')

    api = cc.build('sheets', 'v4', credentials=cc.get_google_credentials())
    meta = api.spreadsheets().get(
        spreadsheetId=config['file'],
        fields='sheets.properties.title'
    ).execute(num_retries=3)
    sheet_titles = [
        s['properties']['title']
        for s in meta.get('sheets', [])
        if s.get('properties', {}).get('title') and not is_system_tab(s['properties']['title'])
    ]
    if not sheet_titles:
        sheet_titles = list(all_tabs.values())

    title_to_code = {v: k for k, v in all_tabs.items()}
    ranges = ["'" + t.replace("'", "''") + "'!A2:U" for t in sheet_titles]
    parts = api.spreadsheets().values().batchGet(
        spreadsheetId=config['file'], ranges=ranges).execute(num_retries=3)['valueRanges']

    routed = {code: [] for code in all_tabs}
    for title, part in zip(sheet_titles, parts, strict=True):
        is_known_tab = title in title_to_code
        tab_code = title_to_code.get(title)
        values = part.get('values', [])
        try:
            rows = parse(title, values)
        except ValueError as err:
            if not is_known_tab and str(err).endswith('invalid header in row 2'):
                continue
            raise
        for q in rows:
            target = resolve_course_code(q.get('topic', ''), all_tabs)
            if not target and tab_code:
                target = tab_code
            if not target:
                raise ValueError(f"{q['id']}: ไม่พบรหัสวิชาในคอลัมน์ M ({q.get('topic', '')})")
            routed[target].append(q)

    path = root / 'data' / 'banks' / (bank + '.json')
    data = json.loads(path.read_text('utf8')) if path.exists() else {}
    if not data.keys() <= all_tabs.keys():
        raise ValueError('Unexpected course in output')
    count = 0
    for code in selected_codes:
        rows = routed[code]
        cc.post_process_cases({code: rows})
        hits = rows
        if topic:
            hits = [q for q in hits if q.get('topic') == topic]
            if not hits:
                raise ValueError('ไม่พบหัวข้อในชีต กรุณาดึงข้อมูลทั้งวิชา')
            print(f'{topic}: {len(hits)} ข้อ')
        if subtopic:
            hits = [q for q in hits if q.get('subtopic') == subtopic]
            if not hits:
                raise ValueError('ไม่พบหัวข้อย่อยในชีต กรุณาดึงข้อมูลทั้งวิชา')
            print(f'{subtopic}: {len(hits)} ข้อ')
        if not rows and data.get(code):
            raise ValueError(f'{code}: refusing to erase a non-empty course')
        if rows:
            data[code] = rows
            count += len(rows)
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    payload_bytes = len(payload.encode('utf-8'))
    if payload_bytes >= cc.CLOUDFLARE_SAFE_FILE_BYTES:
        raise ValueError(f'{bank}.json exceeds Cloudflare 24 MiB limit ({payload_bytes / (1024 * 1024):.2f} MiB)')
    print(f'{bank}: {len(sheet_titles)} tabs scanned, {len(selected_codes)} courses updated, {count} questions in selection')
    if not check and count:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.json.tmp')
        tmp.write_text(payload, 'utf8')
        tmp.replace(path)


def compile_cc(course, check):
    mode = 'all' if not course else ('track' if course.lower() in ('clinic','product','sap') else 'category')
    with tempfile.TemporaryDirectory() as folder:
        out = Path(folder)
        db = 'quiz-data-offline.js'
        if mode != 'all':
            if not cc.load_existing_quiz_data(str(ROOT/db))[1]:
                raise ValueError('No baseline for partial CC1 build')
            shutil.copy2(ROOT/db, out/db)
            src_cc1 = ROOT / 'data' / 'cc1'
            if src_cc1.is_dir():
                shutil.copytree(src_cc1, out / 'data' / 'cc1', dirs_exist_ok=True)
        shutil.copy2(ROOT/'sw.js', out/'sw.js')
        result = subprocess.run([sys.executable, str(ROOT/'compile_offline_db.py'),
                                 '--web-dir', folder, '--mode', mode, '--query='+course],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if result.returncode or not (out/'battle-bank.json').exists():
            raise RuntimeError('CC1 build failed. Check source, access or filter.')
        rows = cc.load_existing_quiz_data(str(out/db))[1]
        count = sum(map(len, rows.values()))
        if not count:
            raise ValueError('Empty CC1')
        assert_cloudflare_size(out / db)
        assert_cloudflare_size(out / 'battle-bank.json')
        out_cc1 = out / 'data' / 'cc1'
        chunk_files = sorted(out_cc1.glob('*.js')) if out_cc1.is_dir() else []
        for chunk_file in chunk_files:
            assert_cloudflare_size(chunk_file)
        max_mb = max((f.stat().st_size for f in chunk_files), default=0) / (1024 * 1024)
        print(f'CC1: {count} questions after merge ({len(chunk_files)} chunks, max {max_mb:.2f} MiB)')
        if not check:
            for image in (out/'images').glob('qimg_*'):
                (ROOT/'images').mkdir(exist_ok=True)
                shutil.copy2(image, ROOT/'images'/image.name)
            dst_cc1 = ROOT / 'data' / 'cc1'
            dst_cc1.mkdir(parents=True, exist_ok=True)
            keep_names = {f.name for f in chunk_files}
            for old in dst_cc1.glob('*.js'):
                if old.name not in keep_names:
                    old.unlink()
            for chunk_file in chunk_files:
                shutil.copy2(chunk_file, dst_cc1 / chunk_file.name)
            for name in (db, 'battle-bank.json', 'sw.js'):
                shutil.copy2(out/name, ROOT/name)



def menu_groups(tag):
    """Group source tabs by the same scope the compiler actually refreshes."""
    if tag['id'] == 'CC':
        categories, rows = cc.load_existing_quiz_data(str(ROOT / 'quiz-data-offline.js'))
        groups = {name: [] for name in ('Clinic', 'Product', 'SAP')}
        for c in categories:
            groups.setdefault(c['track'], []).append((c['name'], 'CC1', c['name']))
        return groups
    groups = {}
    for category in tag['categories']:
        targets = groups.setdefault(category['name'], [])
        for subject in category['courses']:
            bank = subject['year'] if tag['id'] == 'CLASSROOM' else tag['id'] + '1'
            code = subject['code']
            title = BANKS[bank]['tabs'][code]
            targets.append((f"{bank} · {title} · {subject['name']}", bank, code))
    return groups


def choose(prompt, labels):
    print('\n' + prompt)
    for number, label in enumerate(labels, 1):
        print(f'  {number}. {label}')
    while True:
        value = input('เลือกเลข (0 ยกเลิก) > ').strip()
        if value == '0':
            raise SystemExit(0)
        if value.isdecimal() and 1 <= int(value) <= len(labels):
            return int(value) - 1
        print('กรุณาเลือกเลขในรายการ')


def interactive():
    tags = json.loads((ROOT / 'assets/study-hub-manifest.json').read_text('utf8'))['topTags']
    tag = tags[choose('1 · Top Tag', [t['label'] for t in tags])]
    groups = menu_groups(tag)
    group = choose('2 · หมวด', ['ทุกหมวด', *groups])
    targets = list(groups.values())[group-1] if group else sum(groups.values(), [])
    if tag['id'] == 'CLASSROOM' and not group:
        year = choose('ชั้นปี', ['ทุกชั้นปี', *[f'ปี {n}' for n in range(1,6)]])
        if year:
            targets = [t for t in targets if t[1] == f'Y{year}']
    item = choose('3 · วิชา / หัวข้อหลัก (คอลัมน์ M)', ['ทั้งหมดในรายการ', *[t[0] for t in targets]])
    if item:
        targets = [targets[item-1]]
    print('เลือกแล้ว', tag['label'], '·', len(targets), 'รายการ')
    for title, _, _ in targets:
        print('  ', title)
    if tag['id'] != 'CC' and item:
        _, bank, code = targets[0]
        path = ROOT/'data'/'banks'/(bank+'.json')
        if path.exists():
            topics = sorted({q['topic'] for q in json.loads(path.read_text('utf8')).get(code, []) if q.get('topic')})
            if topics:
                chosen = choose('หัวข้อหลัก (M) · จะดึงวิชาทั้งแท็บเพื่อรักษาเลขแถว', ['ทุกหัวข้อ', *topics])
                if chosen:
                    print('หัวข้อที่ตรวจ', topics[chosen-1])
                    return compile_sheet(bank, code, choose('4 · Compile', ['ตรวจเท่านั้น', 'บันทึกในเครื่อง']) == 0, topic=topics[chosen-1])
    check = choose('4 · Compile', ['ตรวจเท่านั้น', 'บันทึกในเครื่อง']) == 0
    if tag['id'] == 'CC':
        compile_cc('topics:'+json.dumps([t[2] for t in targets],ensure_ascii=False) if group or item else '', check)
    else:
        for bank in dict.fromkeys(t[1] for t in targets):
            codes = {code for _, key, code in targets if key == bank}
            compile_sheet(bank, '', check, selected=codes)


if __name__ == '__main__':
    if sys.argv[1:] == ['--menu']:
        interactive()
        sys.exit(0)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bank', choices=['ALL', 'CC1', *BANKS], required=True)
    parser.add_argument('--course', default='', help='Code or tab name (comma-separated for IP/PC/Y1-Y5). CC1 accepts track or tab keyword.')
    parser.add_argument('--topic', default='', help='Optional Topic (Column M) filter for verification')
    parser.add_argument('--subtopic', default='', help='Optional Subtopic (Column N) filter for verification')
    parser.add_argument('--check', action='store_true', help='Validate without saving')
    args = parser.parse_args()
    topic_arg = args.topic.strip() or None
    subtopic_arg = args.subtopic.strip() or None
    if args.bank == 'ALL':
        try:
            for bank_key in BANKS:
                compile_sheet(bank_key, '', args.check)
            compile_cc('', args.check)
        except Exception as exc:
            if os.getenv('GITHUB_ACTIONS'):
                status = getattr(exc, 'status_code', '')
                print(f'::error::ALL {type(exc).__name__} {status} ' +
                      (str(exc) if type(exc) is ValueError else 'Check Sheets access and credentials'))
                sys.exit(1)
            raise
    elif args.bank == 'CC1':
        compile_cc(args.course.strip(), args.check)
    else:
        try:
            compile_sheet(args.bank, args.course.strip(), args.check, topic=topic_arg, subtopic=subtopic_arg)
        except Exception as exc:
            if os.getenv('GITHUB_ACTIONS'):
                status = getattr(exc, 'status_code', '')
                print(f'::error::{args.bank} {type(exc).__name__} {status} ' +
                      (str(exc) if type(exc) is ValueError else 'Check Sheets access and credentials'))
                sys.exit(1)
            raise
