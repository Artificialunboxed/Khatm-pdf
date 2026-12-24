"""Validate local store fields and build an unsigned publishing handoff."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import struct
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
launch = root / 'launch'
out = Path(sys.argv[1] if len(sys.argv) > 1 else "dist")
out.mkdir(exist_ok=True, parents=True)
config = json.loads((root / 'app.json').read_text())['expo']
assert config['ios']['bundleIdentifier'] == config['android']['package'] == 'com.vellumpdf.app'
assert not config['ios']['infoPlist']['UIFileSharingEnabled']
assert not config['android']['allowBackup']
profile = json.loads((root / 'eas.json').read_text())['build']['production']
assert profile['distribution'] == 'store' and profile['android']['buildType'] == 'app-bundle'
limits = dict(name=30, subtitle=30, short_description=80, keywords=100, description=4000)
images = {'apple-icon.png': (root / 'assets/icon.png').read_bytes(),
          'play-icon.png': subprocess.check_output(['convert', str(root / 'assets/icon.png'), '-resize', '512x512', 'PNG32:-']),
          'play-feature.png': (launch / 'play-feature.png').read_bytes(),
          'social.png': (launch / 'social.png').read_bytes()}
expected = [(1024,1024), (512,512), (1024,500), (1200,630)]
for (name, data), size in zip(images.items(), expected):
    assert data.startswith(b'\x89PNG') and struct.unpack('>II',data[16:24]) == size, name
assert images['apple-icon.png'][25] == 2
assert len(images['play-icon.png']) < 1024*1024
dest = out / 'Khatm-PDF-store-kit.zip'
with ZipFile(dest, 'w', ZIP_DEFLATED) as archive:
    for name, data in images.items():
        archive.writestr('art/'+name, data)
    gallery = launch / 'store/gallery/artwork'
    for device, dims in [('App-Store-iPhone', (1320, 2868)), ('App-Store-iPad', (2064, 2752)), ('Google-Play', (1080, 1920))]:
        files = sorted((gallery / device).glob('*.png'))
        assert [f.name[:3] for f in files] == ['01-', '02-', '03-', '04-'], device
        for f in files:
            data = f.read_bytes()
            assert data.startswith(b'\x89PNG\r\n\x1a\n') and struct.unpack('>II', data[16:24]) == dims, f
            assert data[24:26] == bytes([8, 2]), f
            archive.writestr(f'screenshots/en/{device}/{f.name}', data)
    for language in ('en','ar'):
        fields = json.loads((launch / 'store' / (language+'.json')).read_text())
        assert fields['name'] == config['name']
        for field, limit in limits.items():
            text = fields[field].strip()
            length = len(text.encode()) if field == 'keywords' else len(text)
            assert 0 < length <= limit, (field, length)
            stores = ['apple','google']
            if field in ['keywords','subtitle']:
                stores = ['apple']
            if field == 'short_description':
                stores = ['google']
            for store in stores:
                value = text
                if field == 'description' and store == 'apple':
                    value += '\n\nhttps://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
                    assert len(value) <= limit
                archive.writestr(f'{store}/{language}/{field}.txt', value)
    for name in ['RELEASE.md','SECURITY.md','INFRASTRUCTURE.md','store/REVIEW.md']:
        archive.write(launch / name, Path(name).name)
with ZipFile(dest) as archive:
    assert archive.testzip() is None
    print(f'Validated {len(archive.namelist())} store kit entries')
