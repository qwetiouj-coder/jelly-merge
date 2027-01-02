"""Create the standalone and Yandex Games archives from the release tree."""
import re
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist'
out.mkdir(parents=True, exist_ok=True)
subprocess.run(['node', 'tools/versions.mjs', '--check'], check=True, cwd=root)
html = (root/'index.html').read_text(encoding='utf8')
if 'data-open-levels' in html or '/sdk.js' in html:
    raise SystemExit('Expected a standalone, locked index.html')
paths = {'vendor/matter.min.js', 'assets/Oswald-OFL.txt', 'assets/Nunito-OFL.txt'}
for directory, suffixes in [('src', {'.js', '.css'}), ('assets', {'.mp3','.woff','.webp','.svg'})]:
    for path in (root/directory).rglob('*'):
        if path.relative_to(root).as_posix() == 'assets/music/Cloud.mp3':
            continue  # Retired track, still available in the source tree.
        if path.is_file() and path.suffix in suffixes:
            paths.add(path.relative_to(root).as_posix())
required = {'assets/music/'+name+'.mp3' for name in
            ('Menu','Ocean','Jungle','christmas_relax_loop','cloud_kingdom_loop','space_theme_loop')}
for name in ['index.html', *(p for p in paths if p.endswith(('.js','.css')))]:
    required.update(re.findall(r'assets/[\w./-]+\.(?:webp|svg|woff|mp3)', (root/name).read_text(encoding='utf8')))
if required - paths:
    raise SystemExit('Missing assets: '+str(required - paths))
for name in paths:
    if not re.fullmatch(r'[a-zA-Z0-9_./-]+', name) or not (root/name).stat().st_size:
        raise SystemExit('Bad release file: '+name)
for target in ['Web','Yandex']:
    doc = html
    if target == 'Yandex':
        anchor = '<script src="vendor/matter.min.js">'
        if html.count(anchor) != 1:
            raise SystemExit('Unexpected script layout')
        doc = html.replace(anchor, '<script src="/sdk.js"></script>\n    '+anchor)
    dest = out / ('JellyMerge-'+target+'.zip')
    with ZipFile(dest, 'w') as z:
        for name in ['index.html',*sorted(paths)]:
            data = doc.encode() if name == 'index.html' else (root/name).read_bytes()
            item = ZipInfo(name)
            item.external_attr = 0o100644 << 16
            z.writestr(item, data, compress_type=ZIP_DEFLATED)
    with ZipFile(dest) as z:
        size = sum(i.file_size for i in z.infolist())
        if size >= 100_000_000 or z.testzip() or z.namelist().count('index.html') != 1:
            raise SystemExit('Archive validation failed')
        print(dest.name, len(z.namelist()), 'files, bytes unpacked:', size)
