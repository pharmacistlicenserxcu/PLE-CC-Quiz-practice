"""Build matched PvP client and trusted server topic indexes from one release."""
import base64, hashlib, json, re, sys
from pathlib import Path


def assignment(src, name):
    return json.JSONDecoder().raw_decode(src.split(name + ' = ', 1)[1])[0]


def load_cc1_rows(src_path: Path, expected_build: str | None = None):
    src = src_path.read_text('utf8')
    if expected_build and expected_build not in src[:1200]:
        raise ValueError('Use the quiz-data-offline.js matching battle-bank.json')
    if 'window.QUIZ_OFFLINE_CHUNKS = ' in src:
        category_order = assignment(src, 'const categoryOrder')
        chunk_urls = assignment(src, 'window.QUIZ_OFFLINE_CHUNKS')
        by_cat = {}
        for chunk_url in chunk_urls:
            rel = str(chunk_url).split('?', 1)[0].lstrip('./')
            chunk_text = (src_path.parent / rel).read_text('utf8')
            m = re.match(r'^window\.__QUIZ_CC1_CHUNK__\(\s*\d+\s*,\s*(.*)\);\s*$', chunk_text, re.DOTALL)
            if not m:
                raise ValueError(f'Invalid chunk format in {rel}')
            for name, packed in json.loads(m.group(1)):
                decoded = json.loads(base64.b64decode(packed).decode('cp874'))
                by_cat.setdefault(name, []).extend(decoded)
        flat = [q for name in category_order for q in by_cat.get(name, [])]
    else:
        flat = [q for s in assignment(src, 'const packedQuizQuestions').values()
                for q in json.loads(base64.b64decode(s).decode('cp874'))]
    order = assignment(src, 'const flatIndices')
    return [flat[i] for i in order] if order else flat


def main():
    root = Path(__file__).resolve().parents[1]
    read = lambda f: json.loads((root / f).read_text('utf8'))
    pack = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    bank = read('battle-bank.json')
    src_path = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'quiz-data-offline.js'
    rows = load_cc1_rows(src_path, bank['build'])
    assert len(rows) == len(bank['bank'])
    client, groups = {}, {}

    def add(i, q, tag, track, course, category):
        topic = str(q.get('subtopic') or '').strip()
        key = pack([tag, track, course, topic])
        groups.setdefault(key, []).append([i, int(q['answer'])])
        client[i] = [q['question'], q['choices'], tag, track, course, topic, category]

    for i, (q, ch) in enumerate(zip(rows, bank['bank'])):
        if ch == '.':
            continue
        assert ord(ch) - 65 == ['Clinic', 'Product', 'SAP'].index(q['track']) * 5 + q['answer'] - 1
        add(i, q, 'CC', q['track'], q['category'], q['category'])
    assert len(client) == bank['eligible']
    i = len(rows)
    for tag in read('assets/study-hub-manifest.json')['topTags']:
        if tag['id'] == 'CC':
            continue
        for cat in tag['categories']:
            for course in cat['courses']:
                year = course.get('year') if tag['id'] == 'CLASSROOM' else None
                source = 'data/banks/' + (year or tag['id'] + '1') + '.json'
                for q in read(source).get(course['code'], []):
                    opts = q.get('choices', [])
                    if (not q.get('question') or any(q.get(k) for k in
                        ['questionImage', 'caseGroupId', 'caseContext', 'caseStem', 'choiceImages'])
                        or not 2 <= len(opts) <= 5 or not all(opts) or not 1 <= int(q.get('answer', 0)) <= len(opts)):
                        continue
                    add(i, q, tag['id'], year or cat['id'], course['code'], course['short'])
                    i += 1
    version = 'scope-' + hashlib.sha256(pack([bank['build'], groups, client]).encode()).hexdigest()[:18]
    (root / 'data/pvp.json').write_text(pack(dict(build=version, base=bank['build'], rows=client)), 'utf8')
    out = root / 'supabase/functions/pvp-phases'
    out.mkdir(parents=True, exist_ok=True)
    data = pack(dict(build=version, groups=[[json.loads(k), v] for k, v in groups.items()]))
    (out / 'scope.json').write_text(data, 'utf8')
    (root / 'google_apps_script/PvpScope.gs').write_text('const PVP_SCOPE_ = ' + data + ';\n', 'utf8')
    print(len(client), 'eligible,', len(groups), 'topic groups')


if __name__ == '__main__':
    main()
