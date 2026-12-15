"""Native browser evidence. Every selected engine must complete every case.
Run via npm run test:browser; no network other than isolated local fixture.
"""
import json
import csv
import hashlib
import time
import re
import zipfile
import xml.etree.ElementTree as ET
import os
import sys
from itertools import product
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
try:
    from playwright.sync_api import sync_playwright, Error as PlaywrightError
except ImportError:
    print('TENRUSL_BROWSER_BLOCKED: Python Playwright unavailable', file=sys.stderr)
    sys.exit(2)

ROOT = Path(__file__).resolve().parents[2]
ORIGIN, NATIONAL_ORIGIN, VERSION, PIN = sys.argv[1:5]
assert all(urlsplit(o).scheme == 'http' and urlsplit(o).hostname == '127.0.0.1' and urlsplit(o).port and not urlsplit(o).path for o in (ORIGIN, NATIONAL_ORIGIN))
assert ORIGIN != NATIONAL_ORIGIN
assert len(VERSION) <= 80 and re.fullmatch(r'v\d+\.\d+\.\d+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?', VERSION)
assert re.fullmatch(r'[a-f0-9]{64}', PIN)
RELEASE = ROOT / 'public/data' / VERSION
assert hashlib.sha256((RELEASE / 'checksum.json').read_bytes()).hexdigest() == PIN
CATALOG = json.loads((RELEASE / 'checksum.json').read_text(encoding='utf8'))
LEVELS = ('provinsi', 'kabupaten', 'kecamatan', 'kelurahan')
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ROUTES = list(json.loads((ROOT / 'public/assets/frontend-manifest.json').read_text(encoding='utf8'))['routes'])
assert len(ROUTES) == 28 and len(set(ROUTES)) == 28
WIDTHS = (320, 375, 390, 430, 768, 820, 1280, 1440)
LANGS = ('id', 'en', 'ar')
THEMES = (('light', 'light'), ('dark', 'dark'), ('system', 'light'), ('system', 'dark'))
ENGINES = ('chromium', 'firefox', 'webkit')
ARTIFACTS = Path(os.environ.get('TENRUSL_BROWSER_ARTIFACTS', ROOT / '.staging/browser'))
ARTIFACTS.mkdir(parents=True, exist_ok=True)
MATRIX = ARTIFACTS / 'matrix.json'
MATRIX.unlink(missing_ok=True)
BASELINE = os.environ.get('TENRUSL_VISUAL_BASELINE_DIR')
BASELINE_PIN = os.environ.get('TENRUSL_VISUAL_BASELINE_SHA256')
assert not BASELINE_PIN or BASELINE, 'Baseline manifest SHA-256 requires a baseline directory'
if BASELINE:
    from PIL import Image, ImageChops
    # Directory-only comparison remains diagnostic; approval requires a separately reviewed pin.
    if BASELINE_PIN:
        baseline_manifest = (Path(BASELINE) / 'manifest.json').read_bytes()
        assert hashlib.sha256(baseline_manifest).hexdigest() == BASELINE_PIN
        baseline_files = json.loads(baseline_manifest)
        assert set(baseline_files) == {f'{engine}-{i:02d}.png' for engine in ENGINES for i in range(len(ROUTES))}
        for name, digest in baseline_files.items():
            assert hashlib.sha256((Path(BASELINE) / name).read_bytes()).hexdigest() == digest

# WCAG contrast on text against opaque effective ancestor background. This is a
# deliberately limited automated check, not a complete WCAG conformance audit.
CONTRAST = '''() => {
 const rgb=s=>{const m=s.match(/^rgba?\\(([^)]+)\\)$/);if(!m)return null;const a=m[1].split(/[, ]+/).map(Number);return a.length>=3?a:null;};
 const lum=c=>c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
 const el=document.querySelector('article:not([hidden]) h1');const fg=rgb(getComputedStyle(el).color);let bg=null;
 for(let p=el;p;p=p.parentElement){const cs=getComputedStyle(p);if(cs.backgroundImage!=='none')return null;const c=rgb(cs.backgroundColor);if(c&&(c.length===3||c[3]===1)){bg=c;break;}}
 return fg&&bg?(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05):null;
}'''

def choose(page, menu, selector):
    page.locator(f'#{menu} summary').click()
    page.locator(selector).click()
    assert page.locator(f'#{menu} summary').evaluate('(el)=>document.activeElement===el')


def interactions(page):
    page.set_viewport_size({'width': 390, 'height': 850})
    page.goto(ORIGIN + '/docs/', wait_until='load')
    page.wait_for_function("document.documentElement.classList.contains('js-ready')")
    page.locator('#primary-toggle').click()
    assert page.locator('#primary-toggle').get_attribute('aria-expanded') == 'true'
    assert page.locator('#primary-nav a:visible').count() == 4
    assert page.locator('#primary-nav a').first.evaluate('(el)=>document.activeElement===el')
    page.keyboard.press('Escape')
    assert page.locator('#primary-toggle').get_attribute('aria-expanded') == 'false'
    assert page.locator('#primary-toggle').evaluate('(el)=>document.activeElement===el')
    page.locator('#language-menu summary').focus()
    page.keyboard.press('Enter')
    assert page.locator('#language-menu').evaluate('(el)=>el.open')
    page.keyboard.press('Escape')
    assert not page.locator('#language-menu').evaluate('(el)=>el.open')
    assert page.locator('#language-menu summary').evaluate('(el)=>document.activeElement===el')
    page.locator('#nav-toggle').click()
    assert page.locator('#nav-toggle').get_attribute('aria-expanded') == 'true'
    assert page.locator('#docs-search').evaluate('(el)=>document.activeElement===el')
    page.locator('#docs-search').fill('quickstart')
    assert page.locator('[data-doc-link]:visible').count() >= 1
    page.keyboard.press('Escape')
    assert page.locator('#nav-toggle').get_attribute('aria-expanded') == 'false'
    # The standard HTTP test server uses a small synthetic fixture, not the
    # national snapshot. Intercept only the four Bogor-specific requests with
    # canonical records so the UI scenario does not change shared test counts.
    province = next(row for row in json.loads((ROOT / 'data/provinsi.json').read_text(encoding='utf8')) if row['id'] == '6213')
    bogor = [row for row in json.loads((ROOT / 'data/kabupaten/6213.json').read_text(encoding='utf8')) if row['id'] in ('62131001', '62131019')]
    districts = json.loads((ROOT / 'data/kecamatan/62131019.json').read_text(encoding='utf8'))
    def bogor_fixture(route):
        parsed = urlsplit(route.request.url)
        query = parse_qs(parsed.query)
        if parsed.path == '/api/v1/provinsi':
            rows = [province]
        elif parsed.path == '/api/v1/kabupaten' and query.get('provinsi_id') == ['6213']:
            rows = bogor
        elif parsed.path == '/api/v1/kecamatan' and query.get('kabupaten_id') == ['62131019']:
            rows = districts
        elif parsed.path == '/api/v1/search' and query.get('q') == ['Bogor'] and query.get('provinsi_id') == ['6213']:
            rows = [{**row, 'apiPath': '/api/v1/kabupaten/' + row['id']} for row in bogor]
        else:
            route.fallback()
            return
        route.fulfill(status=200, headers={'x-tenrusl-data-version': 'v0.0.0-fixture.1'}, json={'success': True, 'data': rows, 'total': len(rows), 'meta': {'language': query.get('lang', ['id'])[0]}})
    page.route('**/api/v1/**', bogor_fixture)
    page.goto(ORIGIN + '/playground/', wait_until='load')
    choose(page, 'language-menu', 'button[data-locale="id"]')
    page.wait_for_selector('#tenrusl-provinsi option[value="6213"]', state='attached')
    page.locator('#tenrusl-provinsi').select_option('6213')
    page.wait_for_selector('#tenrusl-kabupaten option[value="62131019"]', state='attached')
    assert page.locator('#tenrusl-kabupaten option[value="62131001"]').text_content() == 'Kabupaten Bogor'
    assert page.locator('#tenrusl-kabupaten option[value="62131019"]').text_content() == 'Kota Bogor'
    assert page.locator('#tenrusl-kabupaten option[value="62131001"]').evaluate('(el)=>el.parentElement.tagName') == 'OPTGROUP'
    page.locator('#tenrusl-kabupaten').select_option('62131019')
    page.wait_for_function("document.querySelector('#api-status').textContent.includes('HTTP 200') && document.querySelector('#api-url').textContent.includes('kabupaten_id=62131019')")
    page.locator('#api-endpoint').select_option('/provinsi/{id}')
    page.locator('#param-id').fill('6201')
    page.locator('#search-province').select_option('6213')
    page.locator('#tenrusl-search').fill('Bogor')
    page.locator('#region-search button[type=submit]').click()
    page.wait_for_function("document.querySelector('#tenrusl-search-results').textContent.includes('62131001') && document.querySelector('#tenrusl-search-results').textContent.includes('62131019')")
    prior = page.locator('#tenrusl-json code').text_content()
    prior_url = page.locator('#api-url').text_content()
    choose(page, 'language-menu', 'button[data-locale="en"]')
    assert page.locator('#tenrusl-provinsi').input_value() == '6213'
    assert page.locator('#tenrusl-kabupaten').input_value() == '62131019'
    assert page.locator('#search-province').input_value() == '6213'
    assert page.locator('#tenrusl-search').input_value() == 'Bogor'
    assert page.locator('#param-id').input_value() == '6201'
    assert page.locator('#api-preview').text_content().endswith('lang=en')
    assert page.locator('#api-url').text_content() == prior_url
    assert page.locator('#tenrusl-json code').text_content() == prior
    assert 'City' in page.locator('#tenrusl-kabupaten option[value="62131019"]').text_content()
    page.locator('#tenrusl-search').focus()
    page.keyboard.press('ArrowDown')
    assert page.locator('#tenrusl-search-results button').first.evaluate('(el)=>el===document.activeElement')
    page.keyboard.press('Escape')
    assert page.locator('#tenrusl-search').evaluate('(el)=>el===document.activeElement')
    page.locator('#param-id').fill('6299')
    page.locator('#api-form button[type=submit]').click()
    page.wait_for_function("document.querySelector('#api-status').textContent.includes('HTTP 404') && JSON.parse(document.querySelector('#tenrusl-json code').textContent).success===false")
    # Test the clipboard call independently of the host's clipboard permission.
    page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__tenruslCopied=text;}}})")
    page.locator('#copy-response').click()
    assert page.evaluate('window.__tenruslCopied') == page.locator('#tenrusl-json code').text_content()
    page.locator('#copy-request').click()
    assert page.evaluate('window.__tenruslCopied').endswith('/api/v1/provinsi/6299?lang=en')
    page.locator('#reset-api').click()
    assert page.locator('#api-endpoint').input_value() == '/provinsi'
    assert page.locator('#tenrusl-kabupaten').input_value() == '62131019'
    assert page.locator('#api-url').text_content().endswith('/api/v1/provinsi/6299?lang=en')
    choose(page, 'language-menu', 'button[data-locale="id"]')
    page.unroute('**/api/v1/**', bogor_fixture)
    page.reload(wait_until='load')
    page.wait_for_selector('#tenrusl-provinsi option[value="6201"]', state='attached')
    page.locator('#tenrusl-provinsi').select_option('6201')
    page.wait_for_selector('#tenrusl-kabupaten option[value="62011002"]', state='attached')
    page.locator('#tenrusl-kabupaten').select_option('62011002')
    page.wait_for_selector('#tenrusl-kecamatan option[value="620110022003"]', state='attached')
    page.locator('#tenrusl-kecamatan').select_option('620110022003')
    page.wait_for_selector('#tenrusl-kelurahan option[value="6201100220033004"]', state='attached')
    page.locator('#tenrusl-kelurahan').select_option('6201100220033004')
    page.wait_for_function("document.querySelector('#tenrusl-json code').textContent.includes('6201100220033004')")
    # Intercept only the fixture request. Abort a delayed request and check that
    # the cancelled response cannot replace the next request's JSON.
    delayed=[]
    page.route('**/api/v1/provinsi?*', lambda route: delayed.append(route))
    page.locator('#api-endpoint').select_option('/provinsi')
    page.locator('#api-form button[type=submit]').click()
    page.wait_for_function("!document.querySelector('#cancel-api').disabled")
    page.locator('#cancel-api').click()
    page.unroute('**/api/v1/provinsi?*')
    for route in delayed:
        try:
            route.abort()
        except Exception:
            pass
    page.locator('#api-endpoint').select_option('/provinsi/{id}')
    page.locator('#param-id').fill('6201')
    page.locator('#api-form button[type=submit]').click()
    page.wait_for_function("document.querySelector('#api-status').textContent.includes('HTTP 200') && JSON.parse(document.querySelector('#tenrusl-json code').textContent).data.id==='6201'")
    # Native download UI uses the fixture's real HEAD response, not a synthetic digest.
    page.goto(ORIGIN+'/downloads/', wait_until='load')
    page.wait_for_function("document.querySelector('[data-download-link=csv]').getAttribute('href')?.startsWith('/api/v1/download/csv')")
    page.locator('[data-head-format=csv]').focus()
    page.keyboard.press('Enter')
    page.wait_for_function("/^[a-f0-9]{64}$/.test(document.querySelector('[data-digest=csv]').textContent)")
    import base64
    expected=page.request.head(ORIGIN+'/api/v1/download/csv')
    assert expected.status==200 and 'content-digest' not in expected.headers
    assert page.locator('[data-digest=csv]').text_content()==base64.b64decode(expected.headers['repr-digest'].split(':')[1]).hex()
    assert page.locator('[data-copy-digest=csv]').is_enabled()
    assert page.locator('[data-digest=json]').text_content()=='—'
    choose(page,'language-menu','button[data-locale="ar"]')
    page.wait_for_function("document.querySelector('[data-download-link=csv]').getAttribute('href')?.endsWith('lang=ar')")
    assert page.locator('[data-digest=csv]').text_content()=='—'
    assert page.locator('.github-link').get_attribute('href')=='https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia'
    page.locator('#excel-load').click()
    page.wait_for_function("!document.querySelector('#excel-save').disabled",timeout=30000)
    page.locator('#excel-provinsi').select_option('6201')
    page.locator('#excel-kabupaten').select_option('62011002')
    page.locator('#excel-kecamatan').select_option('620110022003')
    page.locator('#excel-kelurahan').select_option('6201100220033004')
    page.locator('#excel-level').select_option('kelurahan')
    with page.expect_download(timeout=30000) as downloaded:
        page.locator('#excel-save').click()
    assert downloaded.value.suggested_filename.endswith('-6201100220033004-kelurahan.xlsx')
    import zipfile
    with zipfile.ZipFile(downloaded.value.path()) as workbook:
        assert workbook.testzip() is None
        data=workbook.read('xl/worksheets/sheet2.xml').decode('utf8')
        assert '6201100220033004' in data and '00123' in data and '6201100220033005' not in data
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.goto(ORIGIN+'/docs/data-quality/', wait_until='load')
    page.wait_for_function("document.querySelector('[data-quality-status]').textContent.includes('503')")
    assert page.locator('#quality-result').text_content()=='—'
    response=page.goto(ORIGIN+'/definitely-missing', wait_until='load')
    assert response.status == 404 and page.locator('main h1:visible').count()==1
    assert page.locator('meta[name=robots]').get_attribute('content')=='noindex'
    assert page.locator('main article:visible .actions a[href="/"]').count()==1
    response=page.request.get(ORIGIN+'/api/v1/definitely-missing')
    assert response.status==404 and response.json()['success'] is False



def assert_github(page):
    link = page.get_by_role('link', name='GitHub', exact=True)
    assert link.count() == 1 and link.is_visible()
    assert link.get_attribute('href') == 'https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia'
    assert link.get_attribute('target') == '_blank'
    assert set(link.get_attribute('rel').split()) >= {'noopener', 'noreferrer'}
    assert link.evaluate("el => el.previousElementSibling.id === 'theme-menu'")
    box = link.bounding_box()
    assert box and min(box['width'], box['height']) >= 24, box


def national_rows():
    source = RELEASE / 'download/all.csv'
    assert hashlib.sha256(source.read_bytes()).hexdigest() == CATALOG['download/all.csv']
    with source.open(encoding='utf8', newline='') as handle:
        reader = csv.DictReader(handle)
        columns = reader.fieldnames
        groups = {level: [] for level in LEVELS}
        for row in reader:
            groups[row['level']].append(row)
    meta = json.loads((RELEASE / 'meta.json').read_text(encoding='utf8'))
    assert all(len(groups[level]) == meta['stats'][level] for level in LEVELS)
    return columns, groups, meta.get('official_verification', 'unknown')


def workbook_check(path, columns, groups, verification, scope, level, *, stored=False):
    '''Independent streaming XML/ZIP validation against the original release CSV.'''
    expected = {key: [row for row in rows if row['id'].startswith(scope)]
                for key, rows in groups.items() if level in ('all', key)}
    expected = {key: rows for key, rows in expected.items() if rows}
    assert expected
    counts = {key: len(rows) for key, rows in expected.items()}
    with zipfile.ZipFile(path) as workbook:
        assert workbook.testzip() is None
        assert len(workbook.namelist()) == len(set(workbook.namelist())) == 5 + len(expected)
        if stored:
            assert all(info.compress_type == zipfile.ZIP_STORED for info in workbook.infolist())
        sheets = ET.fromstring(workbook.read('xl/workbook.xml')).findall(f'.//{NS}sheet')
        assert [sheet.attrib['name'] for sheet in sheets] == ['Metadata', *expected]
        metadata = {}
        for row in ET.fromstring(workbook.read('xl/worksheets/sheet1.xml')).findall(f'.//{NS}row')[1:]:
            cells = [''.join(c.itertext()) for c in row]
            assert len(cells) == 2
            metadata[cells[0]] = cells[1]
        assert metadata['version'] == VERSION and metadata['source_csv_sha256'] == CATALOG['download/all.csv']
        assert metadata['scope'] == (scope or 'Indonesia') and metadata['level'] == level
        assert metadata['official_verification'] == verification
        for index, (key, records) in enumerate(expected.items(), 2):
            with workbook.open(f'xl/worksheets/sheet{index}.xml') as handle:
                # Clear completed rows from the parent to bound memory during national export validation.
                parent = None
                n = 0
                for event, element in ET.iterparse(handle, events=('start', 'end')):
                    if event == 'start' and element.tag == NS+'sheetData':
                        parent = element
                    if event != 'end' or element.tag != NS+'row':
                        continue
                    cells = {}
                    for cell in element:
                        assert cell.tag == NS+'c' and cell.attrib['t'] == 'inlineStr' and cell.find(NS+'f') is None
                        column = cell.attrib['r'].rstrip('0123456789')
                        assert column not in cells and len(column) == 1 and 'A' <= column <= 'T'
                        cells[column] = ''.join(cell.itertext())
                    actual = [cells.get(chr(65+i), '') for i in range(len(columns))]
                    if n == 0:
                        assert actual == columns
                    else:
                        assert n <= len(records)
                        # Spreadsheet escape tokens are literal text; decode only the exporter escape prefix.
                        actual = [re.sub(r'_x005F_(x[0-9a-f]{4}_)', r'_\1', cell, flags=re.I) for cell in actual]
                        assert actual == [records[n-1][column] for column in columns], (key, n, actual[:2])
                    n += 1
                    parent.remove(element)
                assert n == len(records)+1
    return counts


def national_excel(page, columns, groups, verification):
    page.set_viewport_size({'width': 390, 'height': 850})
    page.goto(NATIONAL_ORIGIN+'/downloads/', wait_until='load')
    choose(page, 'language-menu', 'button[data-locale="id"]')
    page.wait_for_function(f"document.querySelector('[data-version]').textContent === {json.dumps(VERSION)}")
    save, load, cancel = [page.locator('#excel-'+key) for key in ('save','load','cancel')]
    assert save.is_disabled() and cancel.is_disabled()
    csv_pattern = '**/api/v1/download/csv?*'
    def invalid(route):
        if route.request.method == 'GET':
            route.fulfill(status=503, body='unavailable')
        else:
            route.continue_()
    page.route(csv_pattern, invalid)
    load.click()
    page.wait_for_function("!document.querySelector('#excel-load').disabled && document.querySelector('#excel-status').textContent.includes('HTTP 503')")
    assert save.is_disabled()
    page.unroute(csv_pattern, invalid)
    held = []
    def delay(route):
        if route.request.method == 'GET':
            held.append(route)
        else:
            route.continue_()
    page.route(csv_pattern, delay)
    load.click()
    page.wait_for_function("!document.querySelector('#excel-cancel').disabled")
    # Wait until the real CSV request is intercepted, not merely the metadata call.
    deadline = time.monotonic()+10
    while not held and time.monotonic() < deadline:
        page.wait_for_timeout(50)
    assert held
    cancel.click()
    page.wait_for_function("!document.querySelector('#excel-load').disabled")
    assert save.is_disabled()
    for route in held:
        try:
            route.abort()
        except PlaywrightError:
            pass
    page.unroute(csv_pattern, delay)
    page.evaluate('''() => {
      window.__excelLongTasks = [];
      window.__excelPeakHeap = performance.memory?.usedJSHeapSize??null;
      window.__excelHeapTimer=setInterval(()=>{const heap=performance.memory?.usedJSHeapSize;if(Number.isFinite(heap))window.__excelPeakHeap=Math.max(window.__excelPeakHeap??0,heap);},100);
      if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')) {
        new PerformanceObserver(list => window.__excelLongTasks.push(...list.getEntries().map(x=>x.duration))).observe({type:'longtask',buffered:false});
      }
    }''')
    load.click()
    page.wait_for_function("!document.querySelector('#excel-save').disabled",timeout=180000)
    # Choose a real complete branch independently from CSV. All scopes and all nonempty levels.
    village = groups['kelurahan'][0]['id']
    branch = [village[:4*i] for i in range(1,5)]
    results = []
    # Observe actual worksheet encoding and cancel at a cooperative checkpoint; no download may be emitted.
    cancelled_downloads = []
    on_download = lambda download: cancelled_downloads.append(download.suggested_filename)
    page.on('download', on_download)
    page.evaluate("""() => {
      const encode=TextEncoder.prototype.encode;
      window.__excelGenerationObserved=false;
      TextEncoder.prototype.encode=function(value){
        const bytes=encode.call(this,value);
        if(!window.__excelGenerationObserved&&typeof value==='string'&&value.includes('<row r="256"')){
          window.__excelGenerationObserved=true;
          setTimeout(()=>document.querySelector('#excel-cancel').click(),0);
        }
        return bytes;
      };
      window.__restoreExcelEncoder=()=>{TextEncoder.prototype.encode=encode;};
    }""")
    save.click()
    page.wait_for_function("window.__excelGenerationObserved && document.querySelector('#excel-cancel').disabled",timeout=180000)
    page.evaluate("window.__restoreExcelEncoder()")
    assert not cancelled_downloads and save.is_enabled()
    page.remove_listener('download', on_download)
    for depth in range(5):
        scope = branch[depth-1] if depth else ''
        if depth:
            page.locator('#excel-'+LEVELS[depth-1]).select_option(scope)
        for level in ('all', *LEVELS):
            expected = {k: sum(row['id'].startswith(scope) for row in v) for k,v in groups.items() if level in ('all', k)}
            expected = {k:v for k,v in expected.items() if v}
            page.locator('#excel-level').select_option(level)
            if not expected:
                assert save.is_disabled(), (scope,level)
                results.append({'depth':depth,'scope':scope,'level':level,'status':'EMPTY'})
                continue
            fallback = depth==4 and level=='kelurahan'
            if fallback:
                page.evaluate("Object.defineProperty(globalThis,'CompressionStream',{configurable:true,value:undefined})")
            started=time.monotonic()
            with page.expect_download(timeout=180000) as event:
                save.click()
            download=event.value
            assert download.failure() is None
            assert download.suggested_filename == f'wilayah-{VERSION}-{scope or "indonesia"}-{level}.xlsx'
            counts=workbook_check(download.path(), columns, groups, verification, scope, level, stored=fallback)
            assert counts==expected
            results.append({'depth':depth,'scope':scope,'level':level,'status':'PASS','counts':counts,'bytes':Path(download.path()).stat().st_size,'ms':round((time.monotonic()-started)*1000),'zip_store_required':fallback})
            download.delete()
            page.wait_for_function("document.querySelector('#excel-cancel').disabled")
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    # Simulate a release change event and require explicit reload; no stale workbook may be offered.
    page.evaluate("document.dispatchEvent(new CustomEvent('tenrusl:download-release',{detail:{version:'v0.0.0-stale'}}))")
    assert save.is_disabled()
    load.click()
    page.wait_for_function("!document.querySelector('#excel-save').disabled",timeout=180000)
    metrics=page.evaluate("() => {clearInterval(window.__excelHeapTimer);return {long_task_supported:globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')===true,long_tasks:window.__excelLongTasks,heap_sampled_peak_bytes:window.__excelPeakHeap,heap_bytes:performance.memory?.usedJSHeapSize??null};}")
    return {'cases':results,'negative':['http-503','transfer-cancel','export-cancel','stale-release-reload'],'metrics':metrics}


def main():
    reports=[]
    columns, groups, verification = national_rows()
    with sync_playwright() as pw:
        for engine in ENGINES:
            browser=getattr(pw, engine).launch(headless=True)
            try:
                page=browser.new_page(viewport={'width':1440,'height':900}, device_scale_factor=1, reduced_motion='reduce')
                page.set_default_timeout(8000)
                errors=[]
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.route('**/*', lambda route: route.continue_() if any(route.request.url.startswith(o+'/') for o in (ORIGIN,NATIONAL_ORIGIN)) else route.abort())
                cases=[]
                screenshots=[]
                contrast_checks=0
                for i, route in enumerate(ROUTES):
                    page.set_viewport_size({'width':1440,'height':900})
                    response=page.goto(ORIGIN+route, wait_until='load')
                    assert response.status==(404 if route=='/404.html' else 200), route
                    page.wait_for_function("document.documentElement.classList.contains('js-ready')")
                    for lang, (theme, scheme) in product(LANGS, THEMES):
                        choose(page,'language-menu',f'button[data-locale="{lang}"]')
                        assert page.locator('#flag-current').get_attribute('src')==f'/assets/flags/{lang}.svg'
                        assert page.locator(f'[data-locale="{lang}"]').get_attribute('aria-pressed')=='true'
                        page.emulate_media(color_scheme=scheme, reduced_motion='reduce')
                        choose(page,'theme-menu',f'button[data-theme-choice="{theme}"]')
                        for width in WIDTHS:
                            page.set_viewport_size({'width':width,'height':900})
                            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (engine,route,lang,theme,scheme,width)
                            assert page.evaluate('document.documentElement.lang')==lang
                            assert page.evaluate('document.documentElement.dir')==('rtl' if lang=='ar' else 'ltr')
                            assert page.evaluate('document.documentElement.dataset.theme')==theme
                            assert page.locator('main article:visible').count()==1
                            assert page.locator('main h1:visible').count()==1
                            assert page.locator('#main').count()==1
                            assert_github(page)
                            assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
                            assert page.locator('#flag-current').evaluate('(el)=>el.complete && el.naturalWidth>0')
                            assert page.locator('img[src="/assets/logo.svg"]').first.evaluate('(el)=>el.complete && el.naturalWidth>0')
                            assert page.evaluate("Array.from(document.querySelectorAll('svg use')).every(e => (e.getAttribute('href') || '').startsWith('/assets/icons.svg#'))")
                            ratio=page.evaluate(CONTRAST)
                            if ratio is not None:
                                assert ratio>=3, (route,lang,theme,width,ratio)
                                contrast_checks+=1
                            key=f'{i:02d}-{lang}-{theme}-{scheme}-{width}'
                            cases.append(key)
                            if lang=='id' and theme=='light' and width==1440:
                                name=f'{engine}-{i:02d}.png'
                                page.screenshot(path=str(ARTIFACTS/name), animations='disabled')
                                screenshots.append(name)
                                if BASELINE:
                                    with Image.open(ARTIFACTS/name) as actual, Image.open(Path(BASELINE)/name) as expected:
                                        assert actual.size==expected.size and ImageChops.difference(actual.convert('RGB'),expected.convert('RGB')).getbbox() is None, name
                interactions(page)
                page.locator('#theme-menu summary').focus()
                page.keyboard.press('Tab')
                assert page.locator('.github-link').evaluate('(el)=>el===document.activeElement')
                excel = national_excel(page, columns, groups, verification)
                assert not errors, errors
                assert len(cases)==28*3*4*8 and len(set(cases))==len(cases)
                reports.append({'engine':engine,'version':browser.version,'cases':cases,'count':len(cases),'screenshots':screenshots,'contrast_checks':contrast_checks,'interactions':'PASS','excel':excel})
            finally:
                browser.close()
    report={'schema':2,'version':VERSION,'checksum_sha256':PIN,'csv_sha256':CATALOG['download/all.csv'],'routes':ROUTES,'engines':reports,'count':sum(r['count'] for r in reports),'baseline_compared':bool(BASELINE),'baseline_manifest_sha256':BASELINE_PIN,'scope':'native HTTP layout and interaction; sampled contrast only, not WCAG certification'}
    MATRIX.write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print(f"Native frontend matrix PASS: {report['count']} cases across 3 engines")

if __name__=='__main__':
    try:
        main()
    except PlaywrightError as error:
        message=str(error)
        if ('Executable doesn\'t exist' in message or 'Host system is missing dependencies' in message or 'ERR_BLOCKED_BY_ADMINISTRATOR' in message):
            print('TENRUSL_BROWSER_BLOCKED: browser executable, dependencies or policy unavailable', file=sys.stderr)
            sys.exit(2)
        raise
