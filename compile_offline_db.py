# -*- coding: utf-8 -*-
"""
=============================================================================
  🚀 PLE-CC Quiz Practice -- Offline Database Compiler (v2.1 Pro Edition)
=============================================================================
Source Sheet: 1CaIHXpiiAi8tFFX2IGXwXp2rXUv6JaOMiKBAiVpAV0w
Output: quiz-data-offline.js
Features:
- Pure clean text for Questions and Choices (NO HTML spans, highlights, or colors).
- Standardized math & comparison symbols (≥, ≤, →, ±).
- Strips student recollection tags and leak banners.
- Clean image resolution (strictly eliminates 'Medium', 'Easy', 'Hard', and placeholders).
- High-yield structured clinical & pharmaceutical rationale formatting.
- Selective / Incremental Compilation ("แยกเรื่อง") with Smart Merge.
- Remote Compile & Push via GitHub Actions or Local Batch runner.
- Auto-bump Service Worker cache in sw.js.
=============================================================================
"""

import argparse
import base64
import json
import os
import re
import sys
import tempfile
import time
import urllib.request
import zipfile
import posixpath
import hashlib
import shutil

sys.stdout.reconfigure(encoding='utf-8')

# Support running from within PLE CC Quiz or root repo
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.abspath(os.path.join(CURRENT_DIR, '..'))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from utils.master_cleaner import clean_text_advanced, clean_image_field, strip_internal_tags
from utils.subtopic_classifier import determine_standard_subtopic
from utils.canonical_taxonomy import normalize_taxonomy, CANONICAL_BLUEPRINT

from google.oauth2 import service_account
from googleapiclient.discovery import build

CREDS_FILE = os.environ.get(
    'PLE_CC_GCP_SA_FILE',
    os.path.join(os.path.expanduser('~'), '.secrets', 'gcp', 'gemini-sheets-editor-497118-060a7f15daf9.json'),
)
SPREADSHEET_ID = '1CaIHXpiiAi8tFFX2IGXwXp2rXUv6JaOMiKBAiVpAV0w'
GAS_SCRIPT_ID = '1LB8brFu49jQwb5xR3WeeyW2Su_M8e1X2XX3mxD6sxlO7yVwWpDPwG-tS'
GAS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycby14F6sdMW67mOv2D6EzRW3NMP6rVnzUHKWjwr_8i10y3NWTOrQPvqmmy6p9LIITNrM/exec'

def get_google_credentials():
    """Load credentials from environment variable (GitHub Secrets) or local JSON file."""
    sa_json = os.environ.get('GCP_SA_KEY') or os.environ.get('COMPILE_AND_PUSH')
    scopes = [
        'https://www.googleapis.com/auth/spreadsheets.readonly',
        'https://www.googleapis.com/auth/drive.readonly'
    ]
    if sa_json:
        try:
            info = json.loads(sa_json)
            return service_account.Credentials.from_service_account_info(info, scopes=scopes)
        except Exception as e:
            print(f"  [WARN] Failed to load credentials from GCP_SA_KEY env: {e}")
            
    if os.path.exists(CREDS_FILE):
        return service_account.Credentials.from_service_account_file(CREDS_FILE, scopes=scopes)
        
    # Check parent dir
    parent_creds = os.path.join(PARENT_DIR, 'gemini-sheets-editor-497118-060a7f15daf9.json')
    if os.path.exists(parent_creds):
        return service_account.Credentials.from_service_account_file(parent_creds, scopes=scopes)
        
    raise FileNotFoundError(f"Could not find credentials in GCP_SA_KEY/COMPILE_AND_PUSH or at {CREDS_FILE}")

CLOUDFLARE_MAX_FILE_BYTES = 25 * 1024 * 1024
CLOUDFLARE_SAFE_FILE_BYTES = 24 * 1024 * 1024
CC1_CHUNK_TARGET_BYTES = 3_500_000
CC1_CHUNK_REL_DIR = 'data/cc1'


def load_existing_quiz_snapshot(output_js_path):
    """Parse existing categories, questions, order, and metadata from quiz-data-offline.js (monolithic or chunked)."""
    if not os.path.exists(output_js_path):
        return [], {}, None, None, None
    with open(output_js_path, encoding='utf-8') as f:
        content = f.read()

    def read_assignment(name):
        match = re.search(r'^\s*(?:const|let|var|window\.)?' + re.escape(name) + r'\s*=\s*', content, re.MULTILINE)
        return json.JSONDecoder().raw_decode(content, match.end())[0] if match else None

    def hydrate_rows(rows):
        for question in rows:
            question.setdefault('topic', question.get('category', ''))
            question.setdefault('caseStem', question.get('caseContext', ''))
        return rows

    categories = read_assignment('window.QUIZ_OFFLINE_CATEGORIES')
    timestamp = read_assignment('window.QUIZ_BUILD_TIMESTAMP')
    source_label = read_assignment('window.QUIZ_BUILD_SOURCE')
    flat_indices = read_assignment('const flatIndices')
    chunk_urls = read_assignment('window.QUIZ_OFFLINE_CHUNKS')

    if isinstance(chunk_urls, list):
        base_dir = os.path.dirname(os.path.abspath(output_js_path))
        category_order = read_assignment('const categoryOrder')
        questions = {}
        for chunk_url in chunk_urls:
            rel_path = str(chunk_url).split('?', 1)[0].lstrip('./')
            chunk_path = os.path.join(base_dir, rel_path.replace('/', os.sep))
            if not os.path.exists(chunk_path):
                raise FileNotFoundError(f'Missing CC1 chunk file: {chunk_path}')
            with open(chunk_path, encoding='utf-8') as cf:
                chunk_text = cf.read()
            m = re.match(r'^window\.__QUIZ_CC1_CHUNK__\(\s*\d+\s*,\s*(.*)\);\s*$', chunk_text, re.DOTALL)
            if not m:
                raise ValueError(f'Invalid chunk format in {chunk_path}')
            for cat_name, packed_b64 in json.loads(m.group(1)):
                rows = hydrate_rows(json.loads(base64.b64decode(packed_b64).decode('cp874')))
                questions.setdefault(cat_name, []).extend(rows)
        if isinstance(category_order, list):
            ordered = {}
            for cat_name in category_order:
                ordered[cat_name] = questions.pop(cat_name, [])
            ordered.update(questions)
            questions = ordered
    else:
        encoded = read_assignment('const packedQuizQuestions')
        if encoded is not None:
            questions = {
                name: hydrate_rows(json.loads(base64.b64decode(rows).decode('cp874')))
                for name, rows in encoded.items()
            }
        else:
            questions = read_assignment('window.QUIZ_OFFLINE_QUESTIONS')

    if not isinstance(categories, list) or not isinstance(questions, dict):
        raise ValueError(f'Unable to read existing database: {output_js_path}')

    flat_all = [q for rows in questions.values() for q in rows]
    flat_order = None
    if isinstance(flat_indices, list):
        flat_order = [flat_all[idx]['id'] for idx in flat_indices]
    return categories, questions, flat_order, timestamp, source_label


def load_existing_quiz_data(output_js_path):
    """Parse existing categories and questions from quiz-data-offline.js for smart merge."""
    categories, questions, _, _, _ = load_existing_quiz_snapshot(output_js_path)
    return categories, questions


def write_battle_bank_manifest(output_dir, timestamp, flat_questions):
    """Write compact battle-bank.json from the exact QUIZ_OFFLINE_DB order for Battle Tower & PvP."""
    tracks = {'Clinic': 0, 'Product': 1, 'SAP': 2}
    counts = {'Clinic': 0, 'Product': 0, 'SAP': 0}
    chars = []
    for q in flat_questions:
        choices = q.get('choices')
        ans = q.get('answer')
        track = q.get('track')
        ok = (
            bool(q.get('question')) and
            not q.get('questionImage') and
            not q.get('caseGroupId') and
            not q.get('caseContext') and
            isinstance(choices, list) and
            2 <= len(choices) <= 5 and
            all(isinstance(c, str) and c.strip() for c in choices) and
            isinstance(ans, int) and
            1 <= ans <= len(choices) and
            track in tracks
        )
        if ok:
            counts[track] += 1
            chars.append(chr(65 + tracks[track] * 5 + (ans - 1)))
        else:
            chars.append('.')
    payload = {
        'build': timestamp,
        'total': len(flat_questions),
        'eligible': sum(counts.values()),
        'counts': counts,
        'bank': ''.join(chars),
    }
    bank_path = os.path.join(output_dir, 'battle-bank.json')
    with tempfile.TemporaryDirectory(dir=output_dir, prefix='battle-bank-') as temp_dir:
        temp_bank = os.path.join(temp_dir, 'battle-bank.json')
        with open(temp_bank, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
        os.replace(temp_bank, bank_path)


def write_offline_quiz_data(output_js, categories, questions, source_label, flat_order=None, timestamp_override=None):
    """Write Cloudflare-safe chunked CC1 data files and a compact async loader in quiz-data-offline.js."""
    def compact_json(value):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

    def pack_rows(rows):
        compact_rows = []
        for question in rows:
            record = question.copy()
            if record.get('topic', '') == record.get('category', ''):
                record.pop('topic', None)
            if record.get('caseStem', '') == record.get('caseContext', ''):
                record.pop('caseStem', None)
            compact_rows.append(record)
        # Thai text takes one byte in Windows-874. Escape every character outside
        # ASCII and the common Thai range so the original Unicode survives decoding.
        text = re.sub(r'[^\x00-\x7f\u0e01-\u0e3a\u0e3f-\u0e5b]',
                      lambda m: json.dumps(m[0], ensure_ascii=True)[1:-1], compact_json(compact_rows))
        return base64.b64encode(text.encode('cp874')).decode('ascii')

    def pack_category_segments(name, rows):
        packed = pack_rows(rows)
        if len(packed) <= CC1_CHUNK_TARGET_BYTES or len(rows) <= 1:
            return [(name, packed)]
        mid = len(rows) // 2
        return pack_category_segments(name, rows[:mid]) + pack_category_segments(name, rows[mid:])

    timestamp = timestamp_override or time_str()
    category_order = list(questions.keys())
    flat_all = [q for rows in questions.values() for q in rows]
    total = len(flat_all)
    indexed_ids = {q['id']: index for index, q in enumerate(flat_all)}
    flat_indices = [indexed_ids[question_id] for question_id in flat_order] if flat_order is not None else None
    if flat_indices is not None and all(index == requested for index, requested in enumerate(flat_indices)):
        flat_indices = None
    ordered_db = [flat_all[index] for index in flat_indices] if flat_indices is not None else flat_all

    cat_track_map = {
        c['name']: c.get('track', '')
        for c in categories
        if isinstance(c, dict) and c.get('name')
    }
    track_buckets = {'clinic': [], 'product': [], 'sap': [], 'other': []}
    for cat_name, rows in questions.items():
        track_name = cat_track_map.get(cat_name) or get_track_for_sheet(cat_name)
        slug = {'Clinic': 'clinic', 'Product': 'product', 'SAP': 'sap'}.get(track_name, 'other')
        track_buckets[slug].extend(pack_category_segments(cat_name, rows))

    chunk_specs = []
    for slug in ('clinic', 'product', 'sap', 'other'):
        segments = track_buckets[slug]
        if not segments:
            continue
        part_num = 1
        current = []
        current_bytes = 64
        for seg_name, seg_b64 in segments:
            seg_bytes = len(compact_json([seg_name, seg_b64]).encode('utf-8')) + 1
            if current and current_bytes + seg_bytes > CC1_CHUNK_TARGET_BYTES:
                chunk_specs.append((f'{slug}-{part_num:02d}.js', current))
                part_num += 1
                current = [[seg_name, seg_b64]]
                current_bytes = 64 + seg_bytes
            else:
                current.append([seg_name, seg_b64])
                current_bytes += seg_bytes
        if current:
            chunk_specs.append((f'{slug}-{part_num:02d}.js', current))

    output_dir = os.path.dirname(os.path.abspath(output_js))
    data_dir = os.path.join(output_dir, 'data')
    os.makedirs(data_dir, exist_ok=True)
    cc1_dir = os.path.join(output_dir, 'data', 'cc1')

    chunk_urls = []
    with tempfile.TemporaryDirectory(dir=data_dir, prefix='cc1-chunks-') as temp_chunks_dir:
        written_files = []
        for idx, (filename, entries) in enumerate(chunk_specs):
            chunk_text = f'window.__QUIZ_CC1_CHUNK__({idx},{compact_json(entries)});\n'
            chunk_bytes = chunk_text.encode('utf-8')
            if len(chunk_bytes) >= CLOUDFLARE_SAFE_FILE_BYTES:
                raise ValueError(
                    f'Chunk {filename} exceeds Cloudflare safe limit: {len(chunk_bytes) / (1024 * 1024):.2f} MiB'
                )
            chunk_hash = hashlib.sha256(chunk_bytes).hexdigest()[:8]
            temp_chunk = os.path.join(temp_chunks_dir, filename)
            with open(temp_chunk, 'wb') as cf:
                cf.write(chunk_bytes)
            written_files.append((filename, temp_chunk))
            chunk_urls.append(f'{CC1_CHUNK_REL_DIR}/{filename}?h={chunk_hash}')

        os.makedirs(cc1_dir, exist_ok=True)
        keep_names = {fname for fname, _ in written_files}
        for existing in os.listdir(cc1_dir):
            if existing.endswith('.js') and existing not in keep_names:
                os.remove(os.path.join(cc1_dir, existing))
        for filename, temp_chunk in written_files:
            os.replace(temp_chunk, os.path.join(cc1_dir, filename))

    loader_body = f'''/** PLE-CC Quiz Practice - Offline Database (v2.3 Cloudflare Chunked)
 * Total Questions: {total} across {len(categories)} Categories ({len(chunk_urls)} chunks)
 * Build Timestamp: {timestamp} (UTC+7)
 * Build Source: {source_label}
 */
window.QUIZ_GOOGLE_SHEET_ID = {json.dumps(SPREADSHEET_ID)};
window.QUIZ_GAS_SCRIPT_ID = {json.dumps(GAS_SCRIPT_ID)};
window.QUIZ_GAS_WEBAPP_URL = {json.dumps(GAS_WEBAPP_URL)};
window.QUIZ_BUILD_TIMESTAMP = {json.dumps(timestamp)};
window.QUIZ_BUILD_SOURCE = {json.dumps(source_label)};
window.QUIZ_TOTAL_QUESTIONS = {total};
window.QUIZ_OFFLINE_CATEGORIES = {compact_json(categories)};
window.QUIZ_OFFLINE_CHUNKS = {compact_json(chunk_urls)};
window.QUIZ_OFFLINE_LOADED = false;
window.QUIZ_OFFLINE_ERROR = null;
window.QUIZ_OFFLINE_QUESTIONS = {{}};
window.QUIZ_OFFLINE_DB = [];

(() => {{
  const categoryOrder = {compact_json(category_order)};
  const flatIndices = {compact_json(flat_indices)};
  const chunks = window.QUIZ_OFFLINE_CHUNKS || [];
  const received = new Array(chunks.length);
  let loaded = 0;
  let settled = false;
  let resolveReady, rejectReady;
  window.QUIZ_OFFLINE_READY = new Promise((resolve, reject) => {{
    resolveReady = resolve;
    rejectReady = reject;
  }});

  function finalize() {{
    const decoder = new TextDecoder('windows-874');
    const byCat = Object.create(null);
    for (let idx = 0; idx < received.length; idx++) {{
      const entries = received[idx] || [];
      for (const [name, packed] of entries) {{
        const binary = atob(packed);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const rows = JSON.parse(decoder.decode(bytes));
        for (const q of rows) {{
          q.topic ??= q.category || '';
          q.caseStem ??= q.caseContext || '';
        }}
        if (byCat[name]) {{
          for (const q of rows) byCat[name].push(q);
        }} else {{
          byCat[name] = rows;
        }}
      }}
    }}
    window.QUIZ_OFFLINE_QUESTIONS = Object.fromEntries(
      categoryOrder.map(name => [name, byCat[name] || []])
    );
    const flat = Object.values(window.QUIZ_OFFLINE_QUESTIONS).flat();
    window.QUIZ_OFFLINE_DB = flatIndices ? flatIndices.map(index => flat[index]) : flat;
    window.QUIZ_OFFLINE_LOADED = true;
    settled = true;
    resolveReady(window.QUIZ_OFFLINE_DB);
    window.dispatchEvent(new CustomEvent('quiz-offline-ready', {{
      detail: {{ total: window.QUIZ_OFFLINE_DB.length }}
    }}));
  }}

  if (!chunks.length) {{
    finalize();
    return;
  }}

  window.__QUIZ_CC1_CHUNK__ = (idx, entries) => {{
    if (settled || idx < 0 || idx >= chunks.length) return;
    if (received[idx] === undefined) loaded += 1;
    received[idx] = entries;
    if (loaded === chunks.length) finalize();
  }};

  const parent = document.head || document.documentElement;
  const isFileProto = typeof location !== 'undefined' && location.protocol === 'file:';
  const scriptBase = (document.currentScript && document.currentScript.src) || (typeof location !== 'undefined' ? location.href : '');
  const loadChunk = (url, attempt) => {{
    const s = document.createElement('script');
    s.async = true;
    const rawRel = isFileProto ? url.split('?')[0] : url;
    const resolved = scriptBase ? new URL(rawRel, scriptBase).href : rawRel;
    s.src = attempt > 0 && !isFileProto ? `${{resolved}}${{resolved.includes('?') ? '&' : '?'}}_r=${{attempt}}` : resolved;
    s.onerror = () => {{
      s.remove();
      if (attempt < 1 && !isFileProto) {{
        loadChunk(url, attempt + 1);
      }} else if (!settled) {{
        settled = true;
        const err = new Error(`Failed to load offline quiz chunk: ${{rawRel}}`);
        window.QUIZ_OFFLINE_ERROR = err.message;
        rejectReady(err);
      }}
    }};
    parent.appendChild(s);
  }};
  for (const url of chunks) loadChunk(url, 0);
}})();
'''
    loader_bytes = loader_body.encode('utf-8')
    if len(loader_bytes) >= CLOUDFLARE_SAFE_FILE_BYTES:
        raise ValueError(
            f'Loader quiz-data-offline.js exceeds Cloudflare safe limit: {len(loader_bytes) / (1024 * 1024):.2f} MiB'
        )
    with tempfile.TemporaryDirectory(dir=output_dir, prefix='quiz-data-') as temp_dir:
        temp_js = os.path.join(temp_dir, 'quiz-data-offline.js')
        with open(temp_js, 'wb') as f:
            f.write(loader_bytes)
        os.replace(temp_js, output_js)
    write_battle_bank_manifest(output_dir, timestamp, ordered_db)


CHOICE_LETTERS = 'กขคงจ'
TRACK_ALIASES = {
    'clinic': 'Clinic', 'คลินิก': 'Clinic', 'product': 'Product', 'ผลิตภัณฑ์': 'Product',
    'titration': 'Product', 'solid': 'Product', 'liquid': 'Product',
    'sap': 'SAP', 'สังคม': 'SAP', 'กฎหมาย': 'SAP',
}


def build_choices_and_answer(raw_choices, raw_answer, location):
    choices = [clean_text_advanced(choice, is_choice=True) for choice in raw_choices]
    empty_choices = [str(i) for i, choice in enumerate(choices, 1) if not choice]
    if empty_choices:
        print(f'  [WARN] {location}: blank choice(s) {", ".join(empty_choices)}')
    answer_text = str(raw_answer if raw_answer is not None else '').strip()
    answer_match = re.fullmatch(r'(?:ข้อ\s*|answer\s*[:.]?\s*)?([1-5A-Eกขคงจ])(?:\.0+|[.)])?', answer_text, re.IGNORECASE)
    answer = 0
    if answer_match:
        key = answer_match[1].upper()
        keys = '12345' if key.isdigit() else 'ABCDE' if key.isascii() else CHOICE_LETTERS
        answer = keys.index(key) + 1
    if not answer:
        print(f'  [WARN] {location}: invalid or missing answer key {answer_text!r}')
    elif not choices[answer - 1]:
        print(f'  [WARN] {location}: answer key points to blank choice {answer}')
    return choices, answer


def parse_response(kind, key, options, images, mc_key, location):
    """B and D are only interpreted on sheets with the new headers."""
    form = re.sub(r'[ _/-]', '', str(kind or '').casefold())
    key = '' if key is None else str(key).strip()
    if form in ('', 'mcq'):
        if key:
            raise ValueError(f'{location}: MCQ uses J, clear D or choose B')
        return (*build_image_choices(options, images, mc_key, location), {})
    if any(('' if x is None else str(x)).strip() for x in [*options, *images, mc_key]):
        raise ValueError(f'{location}: non-MCQ uses D only, clear E:J')
    if form in ('truefalse', 'trueorfalse', 'tf', 'ถูกผิด'):
        normalized = key.casefold()
        if normalized in ('true', 't', 'ถูก', 'จริง', '1', 'yes', 'ใช่'):
            answer = 1
        elif normalized in ('false', 'f', 'ผิด', 'เท็จ', '0', 'no', 'ไม่ใช่'):
            answer = 2
        else:
            raise ValueError(f'{location}: D must be TRUE or FALSE')
        return ['ถูก', 'ผิด'], answer, [], {'questionType': 'tf'}
    if form in ('shortanswer', 'short', 'sa', 'ตอบสั้น', 'คำตอบสั้น'):
        accepted = list(dict.fromkeys(x.strip() for x in key.split('|') if x.strip()))
        if not accepted or any(len(x) > 500 or re.search(r'<[a-zA-Z!/]|^#(?:REF!|VALUE!)', x) for x in accepted):
            raise ValueError(f'{location}: invalid short answer in D')
        return [], 0, [], {'questionType': 'short', 'acceptedAnswers': accepted}
    raise ValueError(f'{location}: unknown format in B')


def format_explanation(raw_explanation, choices, answer, fields=None):
    cleaned = clean_text_advanced(raw_explanation)
    if cleaned:
        return cleaned.replace('\n', '<br>')
    q_type = (fields or {}).get('questionType')
    if q_type == 'short':
        accepted = (fields or {}).get('acceptedAnswers') or []
        return ('✅ คำตอบที่ถูกต้อง: ' + ' / '.join(accepted)) if accepted else ''
    if q_type == 'tf' and answer in (1, 2):
        return f'✅ คำตอบที่ถูกต้อง: {choices[answer - 1]}'
    if not answer:
        return ''
    return f'✅ คำตอบที่ถูกต้อง: ข้อ {CHOICE_LETTERS[answer - 1]}. {choices[answer - 1]}'

def build_image_choices(values, images, answer, location):
    """Keep answer numbers stable even if a cell contains only a picture."""
    labels, refs = [], []
    for value, embedded in zip(values, images):
        label = normalize_math_and_entities(value)
        formula = re.match(r'^=(?:_xlfn\.)?IMAGE\(\s*"([^"]+)"', label, re.I)
        if formula:
            embedded = embedded or clean_image_field(formula.group(1))
            label = ''
        elif re.match(r'^(?:https?://\S+\.(?:png|jpe?g|webp|gif)(?:[?#]\S*)?|images/\S+|data:image/\S+)$', label, re.I):
            embedded = embedded or label
            label = ''
        if embedded and label.lower() in ('', 'cellimage', '#value!', '#n/a', '#name?'):
            label = 'รูปภาพ'
        labels.append(label)
        refs.append(embedded or '')
    choices, key = build_choices_and_answer(labels, answer, location)
    return choices, key, refs


def extract_in_cell_images(excel_path, images_dir):
    """Read the same downloaded XLSX snapshot for full and selective builds."""
    os.makedirs(images_dir, exist_ok=True)
    extracted_map = {}
    try:
        import xml.etree.ElementTree as ET
        with zipfile.ZipFile(excel_path) as z:
            if 'xl/workbook.xml' not in z.namelist() or 'xl/_rels/workbook.xml.rels' not in z.namelist():
                return extracted_map

            wb_xml = z.read('xl/workbook.xml').decode('utf-8')
            root = ET.fromstring(wb_xml)
            sheets_map = {}
            for elem in root.findall('.//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}sheet'):
                name = elem.attrib['name']
                r_id = elem.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']
                sheets_map[r_id] = name

            wb_rels = z.read('xl/_rels/workbook.xml.rels').decode('utf-8')
            rels_root = ET.fromstring(wb_rels)
            sheet_files_map = {}
            for elem in rels_root.findall('{http://schemas.openxmlformats.org/package/2006/relationships}Relationship'):
                r_id = elem.attrib['Id']
                target = elem.attrib['Target']
                if r_id in sheets_map:
                    sheet_files_map[posixpath.normpath(posixpath.join('xl', target)).lstrip('/')] = sheets_map[r_id]

            def save_image(sheet_name, row_idx, col_idx, img_zip_path):
                if img_zip_path not in z.namelist() or not img_zip_path.startswith('xl/media/'):
                    return
                img_data = z.read(img_zip_path)
                ext = os.path.splitext(img_zip_path)[1].lower()
                if ext not in ('.png', '.jpeg', '.jpg', '.webp', '.gif'):
                    return
                digest = hashlib.sha256(img_data).hexdigest()[:24]
                out_fname = f"qimg_{digest}{ext}"
                out_fpath = os.path.join(images_dir, out_fname)
                with open(out_fpath, 'wb') as img_out:
                    img_out.write(img_data)
                extracted_map[(sheet_name, row_idx, col_idx)] = f"images/{out_fname}"

            drawing_to_sheet = {}
            for name in z.namelist():
                if name.startswith('xl/worksheets/_rels/'):
                    sheet_xml = 'xl/worksheets/' + name.replace('xl/worksheets/_rels/', '').replace('.rels', '')
                    sheet_name = sheet_files_map.get(sheet_xml)
                    if not sheet_name: continue
                    rels_content = z.read(name).decode('utf-8')
                    r_elem = ET.fromstring(rels_content)
                    for rel in r_elem.findall('{http://schemas.openxmlformats.org/package/2006/relationships}Relationship'):
                        target = rel.attrib.get('Target', '')
                        if 'drawing' in target:
                            d_name = os.path.basename(target)
                            drawing_to_sheet[d_name] = sheet_name

            for d_name, sheet_name in drawing_to_sheet.items():
                d_path = f'xl/drawings/{d_name}'
                d_rels_path = f'xl/drawings/_rels/{d_name}.rels'
                if d_path not in z.namelist() or d_rels_path not in z.namelist():
                    continue

                d_rels_content = z.read(d_rels_path).decode('utf-8')
                d_rels_root = ET.fromstring(d_rels_content)
                media_map = {}
                for rel in d_rels_root.findall('{http://schemas.openxmlformats.org/package/2006/relationships}Relationship'):
                    r_id = rel.attrib['Id']
                    target = rel.attrib['Target']
                    media_map[r_id] = posixpath.normpath(posixpath.join('xl/drawings', target)).lstrip('/')

                drawing_xml = z.read(d_path).decode('utf-8')
                draw_root = ET.fromstring(drawing_xml)
                for anchor in draw_root.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing}twoCellAnchor') + \
                              draw_root.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing}oneCellAnchor'):
                    from_elem = anchor.find('{http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing}from')
                    if from_elem is None: continue
                    col_elem = from_elem.find('{http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing}col')
                    row_elem = from_elem.find('{http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing}row')
                    if col_elem is None or row_elem is None: continue
                    col_idx = int(col_elem.text)
                    row_idx = int(row_elem.text) + 1

                    blip = anchor.find('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip')
                    if blip is None: continue
                    embed_id = blip.attrib.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed')
                    if not embed_id or embed_id not in media_map: continue

                    img_zip_path = media_map[embed_id]
                    save_image(sheet_name, row_idx, col_idx, img_zip_path)

            # Excel "Place in Cell" uses value metadata rather than drawing anchors.
            rich = 'xl/richData/'
            parts = ['richValueRel.xml', '_rels/richValueRel.xml.rels',
                     'rdrichvalue.xml', 'rdrichvaluestructure.xml']
            if 'xl/metadata.xml' in z.namelist() and all(rich + f in z.namelist() for f in parts):
                from openpyxl.utils.cell import coordinate_to_tuple
                refs, rels, values, structures = [ET.fromstring(z.read(rich + f)) for f in parts]
                targets = {rel.get('Id'): posixpath.normpath(posixpath.join(rich, rel.get('Target'))).lstrip('/')
                           for rel in rels if rel.get('Type', '').endswith('/image')}
                paths = [targets.get(ref.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')) for ref in refs]
                images = {}
                for index, value in enumerate(values):
                    structure = structures[int(value.get('s', 0))]
                    if structure.get('t') == '_localImage':
                        image_idx = int(value[0].text)
                        if 0 <= image_idx < len(paths):
                            images[index] = paths[image_idx]
                metadata = ET.fromstring(z.read('xl/metadata.xml'))
                rich_values = metadata.findall('./{*}futureMetadata[@name="XLRICHVALUE"]/{*}bk')
                by_vm = {}
                for vm, block in enumerate(metadata.findall('./{*}valueMetadata/{*}bk'), 1):
                    rc = block.find('{*}rc')
                    if rc is None or int(rc.get('v')) >= len(rich_values):
                        continue
                    binding = rich_values[int(rc.get('v'))].find('.//{*}rvb')
                    if binding is not None:
                        by_vm[str(vm)] = images.get(int(binding.get('i')))
                for filename, sheet_name in sheet_files_map.items():
                    sheet = ET.fromstring(z.read(filename))
                    for cell in sheet.findall('.//{*}c[@vm]'):
                        path = by_vm.get(cell.get('vm'))
                        if path:
                            row, col = coordinate_to_tuple(cell.get('r'))
                            save_image(sheet_name, row, col - 1, path)
        print(f"     [OK] Extracted {len(extracted_map)} embedded images.")
    except Exception as e:
        print(f"     [WARN] In-cell image extraction skipped: {e}")
    return extracted_map


def normalize_math_and_entities(val):
    if val is None or val == '':
        return ""
    s = str(val).strip()
    s = re.sub(r'\$it;', '<', s, flags=re.IGNORECASE)
    s = re.sub(r'&it;', '<', s, flags=re.IGNORECASE)
    s = re.sub(r'\$lt;', '<', s, flags=re.IGNORECASE)
    s = re.sub(r'\$gt;', '>', s, flags=re.IGNORECASE)
    s = re.sub(r'&amp;lt;', '<', s, flags=re.IGNORECASE)
    s = re.sub(r'&amp;gt;', '>', s, flags=re.IGNORECASE)
    s = re.sub(r'/sqrt(?=[(\[{a-zA-Z0-9\s])', r'\\sqrt', s)
    return s

def bump_service_worker_cache(sw_path):
    """Automatically increment Service Worker cache version in sw.js."""
    if not os.path.exists(sw_path):
        return
    try:
        with open(sw_path, 'r', encoding='utf-8') as f:
            content = f.read()
        m = re.search(r"const\s+CACHE_NAME\s*=\s*['\"]ple-cc-quiz-practice-v(\d+(?:\.\d+)*)['\"];", content)
        if m:
            curr_v = m.group(1)
            parts = curr_v.split('.')
            parts[-1] = str(int(parts[-1]) + 1)
            new_v = '.'.join(parts)
            new_content = content[:m.start(1)] + new_v + content[m.end(1):]
            with open(sw_path, 'w', encoding='utf-8') as f:
                f.write(new_content)
            print(f"  ⚡ Service Worker cache bumped: v{curr_v} -> v{new_v}")
        else:
            print("  [INFO] Service Worker cache version pattern not matched.")
    except Exception as e:
        print(f"  [WARN] Failed to bump Service Worker cache: {e}")

def get_track_for_sheet(sheet_name):
    """Determine Track (Clinic, Product, SAP) from sheet name."""
    product_keywords = ['Titration', 'Chromatography', 'Spectroscopy', 'Preformulation', 'Calc', 'Solid', 'Liquid', 'Biopharm', 'Sterile', 'Biotech', 'Chemistry', 'Herbal', 'Food']
    sap_keywords = ['Laws', 'Administration', 'Research']
    if any(p in sheet_name for p in product_keywords):
        return 'Product'
    elif any(s in sheet_name for s in sap_keywords):
        return 'SAP'
    return 'Clinic'

def post_process_cases(offline_questions):
    """Post-process Case Clusters: Auto-Split duplicate Q1s, auto-assign order, and sort Type INT by Track Priority."""
    case_clusters = {}
    for cat_name, q_list in offline_questions.items():
        for q in q_list:
            gid = q.get('caseGroupId')
            if gid:
                scoped_key = f"{q.get('examYear') or 'all'}__{gid}"
                if scoped_key not in case_clusters:
                    case_clusters[scoped_key] = []
                case_clusters[scoped_key].append(q)

    track_priority = {'clinic': 1, 'product': 2, 'sap': 3}
    final_split_clusters = []

    for scoped_key, cluster_qs in case_clusters.items():
        q1_count = sum(1 for q in cluster_qs if q.get('caseOrder') == 1)
        if q1_count > 1:
            chunks = []
            curr_chunk = []
            for q in cluster_qs:
                if q.get('caseOrder') == 1 and curr_chunk:
                    chunks.append(curr_chunk)
                    curr_chunk = []
                curr_chunk.append(q)
            if curr_chunk:
                chunks.append(curr_chunk)

            for chunk_idx, chunk in enumerate(chunks, 1):
                split_suffix = f"__p{chunk_idx}"
                for q in chunk:
                    if not q['caseGroupId'].endswith(split_suffix):
                        q['caseGroupId'] = f"{q['caseGroupId']}{split_suffix}"
                final_split_clusters.append(chunk)
        else:
            final_split_clusters.append(cluster_qs)

    for cluster_qs in final_split_clusters:
        is_int = any(q.get('caseType') == 'INT' or '_INT_' in q.get('caseGroupId', '') for q in cluster_qs)
        if is_int:
            for q in cluster_qs:
                q['caseType'] = 'INT'
            cluster_qs.sort(key=lambda x: (track_priority.get(x.get('track', '').lower(), 99), x.get('caseOrder') or 0))
        else:
            cluster_qs.sort(key=lambda x: x.get('caseOrder') or 0)

        for idx, q in enumerate(cluster_qs):
            q['caseOrder'] = idx + 1
            q['caseTotal'] = len(cluster_qs)

TOPIC_TO_SHEET_MAP = {
    'musculoskeletal': '1. Musculoskeleton',
    'musculoskeleton': '1. Musculoskeleton',
    'cardiovascular': '2. Cardiovascular',
    'dermatologic': '3. Dermatologic',
    'endocrine': '4. Endocrine',
    'gastrointestinal': '5. Gastrointestinal',
    'hematologic': '6. Hematologic',
    'immunologic': '7. Immunologic',
    'infectious diseases': '8. Infectious diseases',
    'infectious': '8. Infectious diseases',
    'neurologic': '9. Neurologic',
    'psychiatric': '10. Psychiatric',
    'pulmonary': '11. Pulmonary',
    'gynaecologic & genitourinary': '12. GynaecologicGenitourinary',
    'gynaecologicgenitourinary': '12. GynaecologicGenitourinary',
    'gynaecologic': '12. GynaecologicGenitourinary',
    'eye disorder': '13. Eye disorder',
    'eye': '13. Eye disorder',
    'oncologic': '14. Oncologic',
    'renal': '15. Renal',
    'toxicology & poisoning': '16. Toxicology & Poisoning',
    'toxicology': '16. Toxicology & Poisoning',
    'clinical nutrition': '18. Clinical Nutrition',
    'nutrition': '18. Clinical Nutrition',
    'herbal medicine & products': '17. Herbal Medicine & Products',
    'herbal medicine': '17. Herbal Medicine & Products',
    'titrations': '1. Titrations',
    'chromatography': '2. Chromatography',
    'spectroscopy & optics': '3. Spectroscopy & Optics',
    'spectroscopy': '3. Spectroscopy & Optics',
    'preformulation & gmp': '4. Preformulation & GMP',
    'preformulation': '4. Preformulation & GMP',
    'pharmaceutical calc': '5. Pharmaceutical Calc',
    'solid dosage forms': '6. Solid Dosage Forms',
    'solid': '6. Solid Dosage Forms',
    'liquid & semisolids': '7. Liquid & Semisolids',
    'liquid': '7. Liquid & Semisolids',
    'biopharm & drug release': '8. Biopharm & Drug Release',
    'biopharm': '8. Biopharm & Drug Release',
    'sterile & special forms': '9. Sterile & Special Forms',
    'sterile': '9. Sterile & Special Forms',
    'biotech products': '10. Biotech Products',
    'biotech': '10. Biotech Products',
    'food products & qa': '12. Food Products & QA',
    'food': '12. Food Products & QA',
    'medicinal chemistry': '13. Medicinal Chemistry',
    'pharmacy laws & ethics': '1. Pharmacy Laws & Ethics',
    'laws': '1. Pharmacy Laws & Ethics',
    'pharmacy administration & sy': '2. Pharmacy Administration & Sy',
    'administration': '2. Pharmacy Administration & Sy',
    'research & biostats': '3. Research & Biostats',
    'research': '3. Research & Biostats',
}


def download_live_spreadsheet_if_needed(excel_path):
    """Download the latest spreadsheet from Google Sheets via export link in CI or when requested."""
    export_url = f"https://docs.google.com/spreadsheets/d/{SPREADSHEET_ID}/export?format=xlsx"
    print(f"\n  🌐 Attempting to fetch latest live spreadsheet from Google Sheets...")
    try:
        req = urllib.request.Request(export_url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=40) as resp:
            if resp.status == 200:
                data = resp.read()
                if len(data) > 100000:
                    with open(excel_path, 'wb') as f:
                        f.write(data)
                    print(f"  ✅ Live spreadsheet downloaded successfully ({len(data):,} bytes)")
                    return True
                else:
                    print(f"  [WARN] Downloaded file too small ({len(data)} bytes), skipping")
    except Exception as e:
        print(f"  [WARN] Could not download live spreadsheet: {e}")
    return False

def compile_from_excel_direct(excel_path, output_js, sw_js, no_sw_bump=False, is_live_sheets=False, skip_images=False):
    import openpyxl
    source_label = "Google Sheets (Live Sync)" if is_live_sheets else "Local Excel (Offline Cache)"
    print("=" * 65)
    print(f"  🚀 [{source_label}] Compiling quiz-data-offline.js")
    print(f"  Source File: {excel_path}")
    print(f"  Target Sheet: {SPREADSHEET_ID}")
    print("=" * 65)
    
    start_time = time.time()
    images_map = {} if skip_images else extract_in_cell_images(
        excel_path, os.path.join(os.path.dirname(output_js), 'images'))
    wb = openpyxl.load_workbook(excel_path, data_only=True)
    wb_formulas = openpyxl.load_workbook(excel_path, data_only=False)
    from urllib.parse import unquote

    def extract_image_ref(val_data, val_formula):
        raw_candidates = [val_formula, val_data]
        for cand in raw_candidates:
            if cand is None:
                continue
            s = str(cand).strip()
            if not s or s.lower() in ('none', 'null', 'cellimage') or s.startswith('#'):
                continue
            # Handle =IMAGE("...") formula
            m = re.search(r'IMAGE\(\s*["\']([^"\']+)["\']', s, re.IGNORECASE)
            if m and m.group(1):
                s = m.group(1).strip()
            elif s.startswith('='):
                continue
            # Convert own GitHub Pages / raw GitHub URLs to local relative images/... for fast offline/online loading
            gh_prefixes = (
                'https://pharmacistlicenserxcu.github.io/PLE-CC-Quiz-practice/images/',
                'https://raw.githubusercontent.com/pharmacistlicenserxcu/PLE-CC-Quiz-practice/main/images/',
            )
            for pref in gh_prefixes:
                if s.startswith(pref):
                    return clean_image_field('images/' + unquote(s[len(pref):]).lstrip('/'))
            image = clean_image_field(s)
            if image:
                return image if image.startswith(('http://', 'https://', 'data:image/', 'images/')) else 'images/' + image.lstrip('/')
        return ''

    all_records = []
    categories_meta = []
    offline_questions = {}

    quiz_sheets = [
        '1. Musculoskeleton', '2. Cardiovascular', '3. Dermatologic', '4. Endocrine',
        '5. Gastrointestinal', '6. Hematologic', '7. Immunologic', '8. Infectious diseases',
        '9. Neurologic', '10. Psychiatric', '11. Pulmonary', '12. GynaecologicGenitourinary',
        '13. Eye disorder', '14. Oncologic', '15. Renal', '16. Toxicology & Poisoning',
        '18. Clinical Nutrition', '17. Herbal Medicine & Products',
        '1. Titrations', '2. Chromatography', '3. Spectroscopy & Optics', '4. Preformulation & GMP',
        '5. Pharmaceutical Calc', '6. Solid Dosage Forms', '7. Liquid & Semisolids',
        '8. Biopharm & Drug Release', '9. Sterile & Special Forms', '10. Biotech Products',
        '12. Food Products & QA', '13. Medicinal Chemistry',
        '1. Pharmacy Laws & Ethics', '2. Pharmacy Administration & Sy', '3. Research & Biostats',
        '📥 รวมข้อสอบด่วน', '🧩 Integrated Case-Based'
    ]

    for sname in quiz_sheets:
        if sname not in wb.sheetnames:
            continue
        ws = wb[sname]
        ws_f = wb_formulas[sname] if sname in wb_formulas.sheetnames else ws
        case_ctx_col, q_col, img_q_col = 2, 3, 4
        c1_col, c2_col, c3_col, c4_col, c5_col = 5, 6, 7, 8, 9
        ans_col, exp_col, img_a_col = 10, 11, 12
        topic_col, subtopic_col, track_col = 13, 14, 15
        note_col, type_col, year_col, case_col = 16, 17, 18, 19

        mixed = (
            str(ws.cell(2, 2).value or '').strip() in ('รูปแบบ','รูปแบบข้อสอบ')
            and str(ws.cell(2, 4).value or '').strip() in ('คำตอบสั้น / ถูกผิด','คำตอบสำหรับข้อเขียนสั้นหรือถูก–ผิด')
        )
        for r in (1, 2):
            for c in range(1, max(20, ws.max_column + 1)):
                v = str(ws.cell(row=r, column=c).value or '').strip()
                if not v: continue
                if 'สถานการณ์' in v or 'Scenario' in v or 'ข้อมูลผู้ป่วย' in v: case_ctx_col = c
                elif 'รูปถาม' in v or 'Question Image' in v: img_q_col = c
                elif 'คำถาม' in v or 'Question' in v: q_col = c
                elif 'ตัวเลือก 1' in v or 'Choice 1' in v: c1_col = c
                elif 'ตัวเลือก 2' in v or 'Choice 2' in v: c2_col = c
                elif 'ตัวเลือก 3' in v or 'Choice 3' in v: c3_col = c
                elif 'ตัวเลือก 4' in v or 'Choice 4' in v: c4_col = c
                elif 'ตัวเลือก 5' in v or 'Choice 5' in v: c5_col = c
                elif 'เฉลย' in v and 'Answer Image' not in v and ('ตัวเลข' in v or 'Answer' in v or 'Key' in v): ans_col = c
                elif 'คำอธิบาย' in v or 'Rationale' in v or ('เฉลย' in v and 'อธิบาย' in v): exp_col = c
                elif 'รูปเฉลย' in v or 'Answer Image' in v: img_a_col = c
                elif 'หัวข้อย่อย' in v or 'Subtopic' in v or 'Filter' in v: subtopic_col = c
                elif 'หัวข้อโรคสภาฯ' in v or 'Topic' in v: topic_col = c
                elif 'Product' in v or 'Track' in v: track_col = c
                elif 'หมายเหตุ' in v or 'Note' in v: note_col = c
                elif 'ประเภท' in v or 'Type' in v: type_col = c
                elif 'ปี' in v or 'Year' in v: year_col = c
                elif 'Case' in v or 'รหัสเคส' in v: case_col = c

        sheet_count = 0
        sheet_track = get_track_for_sheet(sname)
        sheet_records = []

        for r in range(3, ws.max_row + 1):
            q_val = ws.cell(row=r, column=q_col).value
            if str(q_val or '').strip().startswith('[ย้ายไป'):
                continue
            case_ctx_val = ws.cell(row=r, column=case_ctx_col).value
            if (not q_val or not str(q_val).strip()) and (not case_ctx_val or not str(case_ctx_val).strip()):
                continue

            case_ctx = clean_text_advanced(normalize_math_and_entities(case_ctx_val))
            q_text = clean_text_advanced(normalize_math_and_entities(q_val))
            if q_text.startswith('[ย้ายไป'):
                continue
            if not q_text and case_ctx:
                q_text, case_ctx = case_ctx, ''

            choice_cols = (c1_col, c2_col, c3_col, c4_col, c5_col)
            raw_choices = []
            for c in choice_cols:
                value = ws.cell(row=r, column=c).value
                formula = ws_f.cell(row=r, column=c).value
                if re.match(r'^=(?:_xlfn\.)?IMAGE\(', str(formula), re.I):
                    value = formula
                raw_choices.append(value)
            choices, ans_num, choice_images, fields = parse_response(
                ws.cell(r, 2).value if mixed else '', ws.cell(r, 4).value if mixed else '',
                raw_choices, [images_map.get((sname, r, c - 1)) for c in choice_cols],
                ws.cell(row=r, column=ans_col).value, f'{sname}:{r}',
            )
            raw_exp = format_explanation(ws.cell(row=r, column=exp_col).value, choices, ans_num, fields)

            topic = str(ws.cell(row=r, column=topic_col).value or '').strip()
            subtopic = str(ws.cell(row=r, column=subtopic_col).value or '').strip()
            img_q = extract_image_ref(ws.cell(row=r, column=img_q_col).value, ws_f.cell(row=r, column=img_q_col).value)
            img_q = img_q or images_map.get((sname, r, img_q_col - 1), "")
            img_a = extract_image_ref(ws.cell(row=r, column=img_a_col).value, ws_f.cell(row=r, column=img_a_col).value)
            img_a = img_a or images_map.get((sname, r, img_a_col - 1), "")
            note = strip_internal_tags(str(ws.cell(row=r, column=note_col).value or '')).strip()
            exam_type = str(ws.cell(row=r, column=type_col).value or '').strip()
            exam_year = re.sub(r'\.0$', '', str(ws.cell(row=r, column=year_col).value or '').strip())
            case_id = str(ws.cell(row=r, column=case_col).value or '').strip()

            if exam_type in ['ข้อสอบเก่า', '2567']:
                if exam_type == '2567' and not exam_year: exam_year = '2567'
                exam_type = 'ข้อสอบจริง'
            elif exam_type.lower() == 'mock':
                exam_type = 'ข้อสอบจำลอง'

            raw_track = str(ws.cell(row=r, column=track_col).value or '').strip().lower()
            track = TRACK_ALIASES.get(raw_track, sheet_track)
            norm_track, norm_topic, norm_sub = normalize_taxonomy(topic, subtopic, track, sname, q_text)
            norm_topic = str(ws.cell(r, topic_col).value or 'ไม่ระบุหัวข้อหลัก').strip()

            rec = {
                'id': f"{sname}::{r}",
                'sheetName': sname,
                'itemNo': sheet_count + 1,
                'category': norm_topic,
                'topic': norm_topic,
                'subtopic': norm_sub,
                'track': norm_track,
                'caseContext': case_ctx,
                'caseStem': case_ctx,
                'question': q_text,
                'questionImage': img_q,
                'choices': choices,
                **({'choiceImages': choice_images} if any(choice_images) else {}),
                'answer': ans_num,
                **fields,
                'explanation': raw_exp,
                'answerImage': img_a,
                'note': note,
                'examType': exam_type,
                'examYear': exam_year,
                'caseGroupId': case_id,
                'caseOrder': 0,
                'caseType': ''
            }
            sheet_records.append(rec)
            all_records.append(rec)
            sheet_count += 1

        print(f"  [OK] {sname:<35} : {sheet_count:>4} questions ({sheet_track})")

    # Group by Column M (Canonical Topic) regardless of source tab
    grouped_by_topic = {}
    for rec in all_records:
        grouped_by_topic.setdefault(rec['category'], []).append(rec)

    ordered_topics = []
    for trk in ['Clinic', 'Product', 'SAP']:
        for grp in CANONICAL_BLUEPRINT.get(trk, {}):
            if grp in grouped_by_topic:
                ordered_topics.append((trk, grp))
    for grp, recs in grouped_by_topic.items():
        if not any(g == grp for _, g in ordered_topics):
            ordered_topics.append((recs[0].get('track', 'Clinic'), grp))

    categories_meta = []
    offline_questions = {}
    for trk, grp in ordered_topics:
        recs = grouped_by_topic[grp]
        categories_meta.append({
            'name': grp,
            'count': len(recs),
            'track': trk
        })
        offline_questions[grp] = recs

    print("-" * 65)
    print(f"  Grand Total: {len(all_records)} questions across {len(categories_meta)} canonical categories.")

    post_process_cases(offline_questions)

    write_offline_quiz_data(output_js, categories_meta, offline_questions, source_label,
                            flat_order=[rec['id'] for rec in all_records])

    print(f"  💾 Successfully written {len(all_records)} records to {output_js}")
    
    if not no_sw_bump:
        bump_service_worker_cache(sw_js)

    elapsed = time.time() - start_time
    print(f"  ⏱️ Time taken: {elapsed:.2f} seconds.\n")

def main():
    parser = argparse.ArgumentParser(description='PLE-CC Quiz Offline Database Compiler (v2.1 Pro)')
    parser.add_argument('--mode', choices=['all', 'category', 'track'], default='all',
                        help='Compilation mode: all (rebuild all), category (selective category), track (Clinic/Product/SAP)')
    parser.add_argument('--query', type=str, default='',
                        help='Search query for selective category or track name')
    parser.add_argument('--web-dir', type=str, default=CURRENT_DIR,
                        help='Path to PLE CC Quiz web directory')
    parser.add_argument('--skip-images', action='store_true',
                        help='Skip in-cell image extraction export')
    parser.add_argument('--source', choices=['sheets', 'auto', 'excel'], default='sheets',
                        help='Data source: sheets (Google Sheets live sync, default), auto, excel (local only)')
    parser.add_argument('--allow-local', action='store_true',
                        help='Explicitly allow compiling from local excel without downloading from Google Sheets')
    parser.add_argument('--no-sw-bump', action='store_true',
                        help='Do not bump Service Worker cache version')
    parser.add_argument('--repack', action='store_true',
                        help='Repack existing quiz-data-offline.js into Cloudflare-safe chunks without downloading Google Sheets')
    args = parser.parse_args()

    mode = args.mode
    query = (args.query or '').strip()
    web_dir = os.path.abspath(args.web_dir)
    output_js = os.path.join(web_dir, 'quiz-data-offline.js')
    sw_js = os.path.join(web_dir, 'sw.js')
    images_dir = os.path.join(web_dir, 'images')

    if args.repack:
        cats, qs, flat_order, orig_ts, orig_source = load_existing_quiz_snapshot(output_js)
        write_offline_quiz_data(
            output_js,
            cats,
            qs,
            orig_source or 'Repacked Offline DB',
            flat_order=flat_order,
            timestamp_override=orig_ts,
        )
        if not args.no_sw_bump:
            bump_service_worker_cache(sw_js)
        cc1_dir = os.path.join(web_dir, CC1_CHUNK_REL_DIR)
        chunk_files = sorted(f for f in os.listdir(cc1_dir) if f.endswith('.js')) if os.path.isdir(cc1_dir) else []
        max_mb = max((os.path.getsize(os.path.join(cc1_dir, f)) for f in chunk_files), default=0) / (1024 * 1024)
        total_qs = sum(len(v) for v in qs.values())
        print(f"Repacked {total_qs} questions across {len(cats)} categories into {len(chunk_files)} chunks (max {max_mb:.2f} MiB)")
        return

    print("=" * 65)
    print("  📝 PLE-CC Quiz Practice -- Offline Database Compiler (v2.1 Pro)")
    print(f"  Target Sheet : {SPREADSHEET_ID}")
    print(f"  Mode         : {mode}")
    if query:
        print(f"  Query        : {query}")
    print(f"  Output JS    : {output_js}")
    print("=" * 65)

    start_time = time.time()
    excel_path = os.path.join(web_dir, 'PLE CC QUIZ.xlsx')
    
    # In CI or if remote sync requested, fetch fresh live sheet from Google Sheets
    is_ci = os.environ.get('GITHUB_ACTIONS') == 'true' or os.environ.get('CI') == 'true'
    download_success = False

    if args.source == 'excel':
        if not args.allow_local and not is_ci:
            print("\n  ⚠️ [WARNING] Fast Local mode will compile from the local Excel file on disk,")
            print("     which may NOT contain the latest questions updated on Google Sheets!")
            ans = input("  Are you sure you want to compile from local Excel? (y/N): ").strip().lower()
            if ans != 'y':
                print("  [CANCELLED] Compilation cancelled. Run with --source sheets to sync from Google Sheets.")
                sys.exit(0)
        print("\n  ⚠️ [NOTICE] Compiling from LOCAL EXCEL file without downloading from Google Sheets.")
    else:
        # Default or sheets: ALWAYS download live spreadsheet directly from Google Sheets
        download_success = download_live_spreadsheet_if_needed(excel_path)
        if not download_success:
            print("\n  ❌ [ERROR] Could not download live spreadsheet from Google Sheets!")
            print("     Compilation aborted to prevent using stale local data.")
            print("     Please check your internet connection or Google Sheets permissions.")
            sys.exit(1)

    if (args.source == 'excel') or (mode == 'all' and not query and os.path.exists(excel_path)):
        try:
            is_live = (args.source != 'excel' and download_success)
            compile_from_excel_direct(excel_path, output_js, sw_js, no_sw_bump=args.no_sw_bump, is_live_sheets=is_live, skip_images=args.skip_images)
            return
        except Exception as ex_err:
            print(f"  [WARN] Fast Excel compile failed: {ex_err}. Falling back to Google Sheets API...")

    creds = get_google_credentials()
    service = build('sheets', 'v4', credentials=creds)

    # 1. Fetch metadata & all sheet names
    print("\n  📊 Fetching spreadsheet metadata...")
    meta = service.spreadsheets().get(spreadsheetId=SPREADSHEET_ID).execute()
    sheet_names = [s['properties']['title'] for s in meta['sheets']]

    SYSTEM_SHEETS = {'สารบัญ', 'Announcements', 'User_Profiles', 'Community_Chat', 'Report_Quiz_Issues', 'Log_Quiz_Results', 'Template', '🔍 รวมข้อสอบ & กรองข้อมูล', '📑 ทะเบียนรหัสเคส', '📖 System Guideline (คู่มือระบบ)', '📚 Canonical Taxonomy', 'Question_Validation_Counts', 'Log_Question_Validations'}
    
    def is_sys_sheet(name):
        return (name in SYSTEM_SHEETS or 
                name.startswith(('Log_', 'Report_', 'Eval_', 'User_', 'Community_', '🔍', '📑', '📖')) or 
                'ทะเบียน' in name or 
                'Guideline' in name or 
                'คู่มือ' in name)

    content_sheets = [s for s in sheet_names if not (is_sys_sheet(s) or s.startswith(('📥', 'QI_')) or 'ด่วน' in s)]
    ingestion_sheets = [s for s in sheet_names if s.startswith(('📥', 'QI_')) or 'ด่วน' in s]

    # 2. Determine target sheets to compile based on mode
    target_content_sheets = []
    is_selective = (mode in ['category', 'track'])

    if mode == 'all':
        target_content_sheets = content_sheets
        print(f"  🌐 Mode 'all': Compiling all {len(content_sheets)} categories.")
    elif mode == 'category':
        if not query:
            print("  [ERROR] Mode 'category' requires --query (e.g. 'Musculo' or 'Cardio')")
            sys.exit(1)
        q_low = query.lower()
        target_content_sheets = [query] if query in content_sheets else [s for s in content_sheets if q_low in s.lower()]
        if query.startswith('topics:'):
            wanted = set(json.loads(query[7:]))
            _, old = load_existing_quiz_data(output_js)
            sources = {q['sheetName'] for topic in wanted for q in old.get(topic, [])}
            ranges = ["'" + name.replace("'", "''") + "'!M3:M" for name in content_sheets]
            result = service.spreadsheets().values().batchGet(spreadsheetId=SPREADSHEET_ID, ranges=ranges).execute(num_retries=3)
            for name, part in zip(content_sheets, result['valueRanges'], strict=True):
                if any(row and str(row[0]).strip() in wanted for row in part.get('values', [])):
                    sources.add(name)
            target_content_sheets = [name for name in content_sheets if name in sources]
            print('ดึงทุกแท็บที่เกี่ยวข้องกับหัวข้อ M เพื่อรักษาเลขแถว')
        if not target_content_sheets:
            print(f"  [ERROR] No category matched query: '{query}'")
            print("  Available categories:")
            for s in content_sheets:
                print(f"    - {s}")
            sys.exit(1)
        print(f"  🎯 Mode 'category': Matched {len(target_content_sheets)} category/categories:")
        for s in target_content_sheets:
            print(f"     -> {s}")
    elif mode == 'track':
        if not query:
            print("  [ERROR] Mode 'track' requires --query ('Clinic', 'Product', or 'SAP')")
            sys.exit(1)
        q_track = query.strip().capitalize()
        target_content_sheets = [s for s in content_sheets if get_track_for_sheet(s).lower() == q_track.lower()]
        if not target_content_sheets:
            print(f"  [ERROR] No sheets found for track: '{query}'. Choose Clinic, Product, or SAP.")
            sys.exit(1)
        print(f"  🏷️ Mode 'track': Matched {len(target_content_sheets)} sheets for Track '{q_track}'.")

    # 3. Smart Merge: Load existing database if selective mode
    offline_questions = {}
    if is_selective:
        _, existing_qs = load_existing_quiz_data(output_js)
        if existing_qs:
            print(f"  📦 Smart Merge: Loaded existing offline DB with {len(existing_qs)} categories.")
            target_sheet_names = set(target_content_sheets)
            offline_questions = {
                category: [q for q in rows if q.get('sheetName') not in target_sheet_names]
                for category, rows in existing_qs.items()
            }
        else:
            print("  [INFO] No existing offline DB found. Building fresh target categories.")
            for s in target_content_sheets:
                offline_questions[s] = []
    else:
        # Full mode: Initialize all content sheet buckets
        for s in content_sheets:
            offline_questions[s] = []

    images_map = {} if args.skip_images else extract_in_cell_images(excel_path, images_dir)

    # 5. Process sheets
    # If selective, we only fetch target content sheets (and ingestion sheet if category belongs to it)
    sheets_to_process = target_content_sheets + ingestion_sheets
    imported_ids = set()
    imported_rows = []

    for s_name in sheets_to_process:
        is_ingestion_sheet = s_name.startswith(('📥', 'QI_')) or 'ด่วน' in s_name
        print(f"  -> Reading sheet: '{s_name}'...")
        read_range = f"'{s_name}'!A2:Z"
        try:
            val_res = service.spreadsheets().values().get(spreadsheetId=SPREADSHEET_ID, range=read_range).execute()
            rows = val_res.get('values', [])
        except Exception as e:
            raise RuntimeError(f"Unable to read '{s_name}', keeping the existing offline database") from e

        if not rows:
            continue

        # Inspect Row 2 header
        header_row = [str(x or '').strip().lower() for x in rows[0]]
        
        # Standard 19-column mapping
        col_map = {
            'q_num': 0,        # Col A: ข้อที่
            'case_ctx': 1,     # Col B: สถานการณ์เคส / ข้อมูลผู้ป่วย
            'q_text': 2,       # Col C: คำถาม
            'q_img': 3,        # Col D: รูปถาม
            'c1': 4,           # Col E: ตัวเลือก 1
            'c2': 5,           # Col F: ตัวเลือก 2
            'c3': 6,           # Col G: ตัวเลือก 3
            'c4': 7,           # Col H: ตัวเลือก 4
            'c5': 8,           # Col I: ตัวเลือก 5
            'ans': 9,          # Col J: เฉลย (ตัวเลข 1-5)
            'exp': 10,         # Col K: คำอธิบายเฉลย
            'ans_img': 11,     # Col L: รูปเฉลย
            'topic': 12,       # Col M: หัวข้อโรคสภาฯ (Topic)
            'subtopic': 13,    # Col N: หัวข้อย่อย (Subtopic)
            'track': 14,       # Col O: Product / Clinic (Track)
            'note': 15,        # Col P: หมายเหตุ (Note)
            'exam_type': 16,   # Col Q: ประเภทข้อสอบ (Exam Type)
            'exam_year': 17,   # Col R: ปี / เลขชุด (Exam Year/Set)
            'case_id': 18,     # Col S: Case ID (รหัสเคส)
            'category_tag': 19 # Col T (ถ้ามี ใน Ingestion sheet)
        }

        # Auto-detect column headers dynamically
        for h_idx, h_text in enumerate(header_row):
            if not h_text: continue
            if 'สถานการณ์' in h_text or 'scenario' in h_text or 'ข้อมูลผู้ป่วย' in h_text or 'case context' in h_text: col_map['case_ctx'] = h_idx
            elif 'รูปถาม' in h_text or 'q_img' in h_text or 'question image' in h_text: col_map['q_img'] = h_idx
            elif 'คำถาม' in h_text or 'question' in h_text: col_map['q_text'] = h_idx
            elif 'ตัวเลือก 1' in h_text or 'choice 1' in h_text: col_map['c1'] = h_idx
            elif 'ตัวเลือก 2' in h_text or 'choice 2' in h_text: col_map['c2'] = h_idx
            elif 'ตัวเลือก 3' in h_text or 'choice 3' in h_text: col_map['c3'] = h_idx
            elif 'ตัวเลือก 4' in h_text or 'choice 4' in h_text: col_map['c4'] = h_idx
            elif 'ตัวเลือก 5' in h_text or 'choice 5' in h_text: col_map['c5'] = h_idx
            elif 'เฉลย' in h_text and 'answer image' not in h_text and ('ตัวเลข' in h_text or '1-5' in h_text or 'answer' in h_text or 'key' in h_text): col_map['ans'] = h_idx
            elif 'คำอธิบาย' in h_text or 'explanation' in h_text: col_map['exp'] = h_idx
            elif 'รูปเฉลย' in h_text or 'ans_img' in h_text or 'answer image' in h_text: col_map['ans_img'] = h_idx
            elif 'หัวข้อย่อย' in h_text or 'subtopic' in h_text: col_map['subtopic'] = h_idx
            elif 'หัวข้อโรค' in h_text or 'topic' in h_text: col_map['topic'] = h_idx
            elif 'product / clinic' in h_text or 'clinic' in h_text or 'track' in h_text: col_map['track'] = h_idx
            elif 'หมายเหตุ' in h_text or 'note' in h_text: col_map['note'] = h_idx
            elif 'ประเภท' in h_text or 'exam type' in h_text or 'examtype' in h_text: col_map['exam_type'] = h_idx
            elif 'ปี' in h_text or 'เลขชุด' in h_text or 'year' in h_text or 'examyear' in h_text: col_map['exam_year'] = h_idx
            elif 'case' in h_text or 'รหัสเคส' in h_text or 'เคส' in h_text: col_map['case_id'] = h_idx
            elif 'ปลายทาง' in h_text or 'หมวดวิชา/ชีต' in h_text or 'หมวดวิชา' in h_text: col_map['category_tag'] = h_idx

        mixed = len(header_row) >= 4 and header_row[1] in ('รูปแบบ','รูปแบบข้อสอบ') and header_row[3] in ('คำตอบสั้น / ถูกผิด','คำตอบสำหรับข้อเขียนสั้นหรือถูก–ผิด')
        data_rows = rows[1:]

        for idx, r in enumerate(data_rows):
            row_num = idx + 3
            needed_cols = max(21 if mixed else 19, max(col_map.values()) + 1)
            while len(r) < needed_cols:
                r.append('')

            q_num_raw = str(r[col_map['q_num']] or '').strip()
            case_ctx_idx = col_map.get('case_ctx', 1)
            case_ctx_raw = str(r[case_ctx_idx] or '').strip() if case_ctx_idx < len(r) else ''
            q_text_raw = str(r[col_map['q_text']] or '').strip()
            q_img_raw = str(r[col_map['q_img']] or '').strip()
            c1_raw = normalize_math_and_entities(r[col_map['c1']])
            c2_raw = normalize_math_and_entities(r[col_map['c2']])
            c3_raw = normalize_math_and_entities(r[col_map['c3']])
            c4_raw = normalize_math_and_entities(r[col_map['c4']])
            c5_raw = normalize_math_and_entities(r[col_map['c5']])
            ans_raw = str(r[col_map['ans']] or '').strip()
            exp_raw = str(r[col_map['exp']] or '').strip()
            ans_img_raw = str(r[col_map['ans_img']] or '').strip()
            topic_raw = str(r[col_map['topic']] or '').strip()
            subtopic_raw = str(r[col_map['subtopic']] or '').strip()
            track_raw = str(r[col_map['track']] or '').strip()
            note_raw = str(r[col_map['note']] or '').strip()
            exam_type = str(r[col_map['exam_type']] or '').strip()
            exam_year = re.sub(r'\.0$', '', str(r[col_map['exam_year']] or '').strip())
            case_id_raw = str(r[col_map['case_id']] or '').strip()
            
            category_tag = ''
            if is_ingestion_sheet:
                cat_idx = col_map.get('category_tag', 18)
                if cat_idx < len(r):
                    category_tag = str(r[cat_idx] or '').strip()

            # TOPIC_TO_SHEET_MAP: Route questions by Column L (Topic / Group)
            topic_clean = re.sub(r'^\d+\.\s*', '', topic_raw).strip().lower()
            topic_mapped_sheet = TOPIC_TO_SHEET_MAP.get(topic_clean)
            target_sheet = category_tag if (is_ingestion_sheet and category_tag) else (topic_mapped_sheet if (is_ingestion_sheet and topic_mapped_sheet) else s_name)

            # In selective mode, skip questions not belonging to target sheets
            if is_selective and target_sheet not in target_content_sheets:
                continue

            if not case_id_raw:
                for cell in r:
                    val_str = str(cell or '').strip()
                    if re.match(r'^CASE_', val_str, re.I):
                        case_id_raw = val_str
                        break

            if not case_id_raw and note_raw:
                m_case = re.search(r'\[CASE:\s*([^\]]+)\]', note_raw, re.I)
                if m_case:
                    case_id_raw = m_case.group(1).strip()

            case_group_id = ''
            case_order = 0
            case_type = ''
            if case_id_raw:
                clean_case = re.sub(r'\s+', '', case_id_raw.upper())
                m_q = re.search(r'^(.*?)(?:[_\-]Q(\d+))?$', clean_case)
                if m_q:
                    case_group_id = m_q.group(1)
                    case_order = int(m_q.group(2)) if m_q.group(2) else 0
                else:
                    case_group_id = clean_case
                    case_order = 0

                if '_INT_' in case_group_id or case_group_id.startswith('CASE_INT'):
                    case_type = 'INT'
                elif '_CLN_' in case_group_id or case_group_id.startswith('CASE_CLN'):
                    case_type = 'CLN'
                elif '_PRD_' in case_group_id or case_group_id.startswith('CASE_PRD'):
                    case_type = 'PRD'
                elif '_SAP_' in case_group_id or case_group_id.startswith('CASE_SAP'):
                    case_type = 'SAP'
                else:
                    case_type = 'STD'

            if is_ingestion_sheet and not category_tag:
                continue

            if not q_text_raw and not c1_raw:
                continue
            if q_text_raw.startswith('[ย้ายไป') or q_text_raw in ['คำถาม', 'Question'] or 'กลับสู่หน้าแรก' in q_text_raw:
                continue

            # 1. Clean Question Text
            q_clean = clean_text_advanced(normalize_math_and_entities(q_text_raw))
            if not q_clean:
                q_clean = f"แบบทดสอบรายข้อ {idx+1}"

            # 2. Subtopic, Topic & Track
            target_topic = topic_raw or 'ไม่ระบุหัวข้อหลัก'
            target_sub = subtopic_raw or determine_standard_subtopic(target_sheet, q_clean, subtopic_raw)
            
            target_track = TRACK_ALIASES.get(track_raw.lower(), get_track_for_sheet(target_sheet))

            # 3. Clean Images
            q_img = clean_image_field(q_img_raw)
            ans_img = clean_image_field(ans_img_raw)
            choice_cols = [col_map[f'c{i}'] for i in range(1, 6)]
            def embedded_at(*fields):
                return next((images_map[(s_name, row_num, col_map[field])] for field in fields
                             if col_map[field] not in choice_cols and (s_name, row_num, col_map[field]) in images_map), '')
            q_img = q_img or embedded_at('q_img', 'q_text', 'case_ctx', 'q_num')
            ans_img = ans_img or embedded_at('ans_img', 'exp', 'ans')
            choices, ans_num, choice_images, fields = parse_response(
                r[1] if mixed else '', r[3] if mixed else '',
                [c1_raw, c2_raw, c3_raw, c4_raw, c5_raw],
                [images_map.get((s_name, row_num, c)) for c in choice_cols],
                ans_raw, f'{s_name}:{row_num}',
            )
            exp_html = format_explanation(exp_raw, choices, ans_num, fields)
            item_no = int(q_num_raw) if q_num_raw.isdigit() else len(offline_questions.get(target_sheet, [])) + 1

            # Direct 1:1 fidelity from Google Sheet (Col P: ประเภทข้อสอบ, Col Q: ปีที่ออกข้อสอบ)
            clean_exam_type = exam_type.strip()
            clean_exam_year = exam_year.strip()

            case_ctx_clean = clean_text_advanced(normalize_math_and_entities(case_ctx_raw))
            norm_track, norm_topic, norm_sub = normalize_taxonomy(target_topic, target_sub, target_track, target_sheet, q_clean)
            norm_topic = target_topic.strip()
            q_obj = {
                'id': f"{s_name}::{row_num}",
                'sheetName': s_name,
                'itemNo': item_no,
                'category': norm_topic,
                'topic': norm_topic,
                'subtopic': norm_sub,
                'track': norm_track,
                'caseContext': case_ctx_clean,
                'caseStem': case_ctx_clean,
                'question': q_clean,
                'questionImage': q_img,
                'choices': choices,
                **({'choiceImages': choice_images} if any(choice_images) else {}),
                'answer': ans_num,
                **fields,
                'explanation': exp_html,
                'answerImage': ans_img,
                'note': strip_internal_tags(note_raw).strip().replace('\n', '<br>'),
                'examType': clean_exam_type,
                'examYear': exam_year,
                'caseGroupId': case_group_id,
                'caseOrder': case_order,
                'caseType': case_type
            }

            if is_selective and is_ingestion_sheet:
                imported_ids.add(q_obj['id'])
                imported_rows.append(q_obj)
            else:
                offline_questions.setdefault(norm_topic, []).append(q_obj)

    if imported_ids:
        # Existing ingestion questions may share a bucket with directly compiled tabs.
        # Keep the newly imported row even if its taxonomy changed.
        for category, rows in offline_questions.items():
            offline_questions[category] = [q for q in rows if q['id'] not in imported_ids]
        for record in imported_rows:
            offline_questions.setdefault(record['category'], []).append(record)

    # 6. Post-process Cases
    post_process_cases(offline_questions)

    # 7. Build categories metadata
    offline_categories = []
    track_order = {'Clinic': 1, 'Product': 2, 'SAP': 3}
    total_q_count = 0

    for cat_name, q_list in offline_questions.items():
        if not q_list: continue
        q_track = q_list[0].get('track') if q_list else ''
        if q_track in ['Clinic', 'Product', 'SAP']:
            cat_track = q_track
        else:
            cat_track = get_track_for_sheet(cat_name)
        total_q_count += len(q_list)
        offline_categories.append({
            'name': cat_name,
            'count': len(q_list),
            'track': cat_track
        })

    offline_categories.sort(key=lambda x: (track_order.get(x['track'], 4), x['name']))

    # 8. Write quiz-data-offline.js
    print(f"\n  💾 Writing to {output_js}...")
    write_offline_quiz_data(output_js, offline_categories, offline_questions, 'Google Sheets (API Sync)')

    # 9. Bump Service Worker cache
    if not args.no_sw_bump:
        bump_service_worker_cache(sw_js)

    elapsed = time.time() - start_time
    print(f"\n  🎉 Compilation Complete! Extracted {total_q_count} clean questions across {len(offline_categories)} categories.")
    print(f"  ⏱️ Time taken: {elapsed:.2f} seconds.\n")

def time_str():
    from datetime import datetime, timezone, timedelta
    tz_thai = timezone(timedelta(hours=7))
    return datetime.now(tz_thai).strftime("%Y-%m-%d %H:%M:%S")

if __name__ == '__main__':
    main()
