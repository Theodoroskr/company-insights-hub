"""Read-only integration checks. Set CLOUD_URL and CLOUD_PUBLISHABLE_KEY to run."""
import json
import os
import urllib.request

URL = os.environ['CLOUD_URL'].rstrip('/')
KEY = os.environ['CLOUD_PUBLISHABLE_KEY']


def rpc(name, body):
    request = urllib.request.Request(
        f'{URL}/rest/v1/rpc/{name}', data=json.dumps(body).encode(),
        headers={'apikey': KEY, 'Content-Type': 'application/json'}, method='POST',
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


for label, input_name, expected in [
    ('Marinopoulos transliteration', 'ΜΑΡΙΝΟΠΟΥΛΟΣ', 'marinopoulos'),
    ('accented lowercase spelling', 'Μαρινόπουλος', 'marinopoulos'),
    ('decomposed accent spelling', 'Μαρινο\u0301πουλος', 'marinopoulos'),
    ('Latin case normalization', 'MARINOPOULOS', 'marinopoulos'),
    ('Greek multi-letter sounds', 'ΘΧΨ', 'thchps'),
    ('registration numbers preserved', '004688037001', '004688037001'),
]:
    actual = rpc('greek_search_text', {'value': input_name})
    assert actual == expected, (label, actual, expected)
    print(f'PASS: {label}')

for query in ['marinopoulos', 'MARINOPOULOS', 'ΜΑΡΙΝΟΠΟΥΛΟΣ', 'Μαρινόπουλος', '004688037001']:
    rows = rpc('search_saved_companies', {'search_country': 'GR', 'search_query': query})
    assert any(row['reg_no'] == '004688037001' for row in rows), query
    assert all(row['country_code'] == 'GR' for row in rows)
    assert all(not ({'raw_source_json', 'registered_address', 'directors_json'} & row.keys()) for row in rows)
    print(f'PASS: saved Greek match for {query}, public fields only')

rows = rpc('search_saved_companies', {'search_country': 'CY', 'search_query': 'marinopoulos'})
assert all(row['country_code'] == 'CY' for row in rows)
print('PASS: unselected countries excluded')

request = urllib.request.Request(
    f'{URL}/functions/v1/search-companies',
    data=json.dumps({'q': 'marinopoulos', 'country': 'gr', 'fresh': True}).encode(),
    headers={'apikey': KEY, 'Content-Type': 'application/json'}, method='POST',
)
with urllib.request.urlopen(request, timeout=40) as response:
    result = json.load(response)
assert any(row['reg_no'] == '004688037001' for row in result['results'])
print('PASS: fresh live lookup preserves saved Greek Latin matches')