"""Research-only wet/dry appearance experiment on four separate NYSDOT cameras.

Optional regeneration: python scripts/train_camera.py [path/to/archive.zip]
Without a path the CC BY 4.0 archive from Zenodo is read into memory.
Only four illustrative source frames are bundled, including errors. No network
requests occur at runtime. See README for dataset attribution and limitations.
"""
import base64
from collections import Counter
from io import BytesIO
import json
from pathlib import Path
import sys
from urllib.request import urlopen
from xml.etree import ElementTree
from zipfile import ZipFile

import numpy as np
from PIL import Image
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix
from sklearn.preprocessing import StandardScaler

ARCHIVE = ('https://zenodo.org/api/records/8370665/files/'
           'NYSDOT_quantitative_content_analysis.zip/content')
OUT = Path(__file__).resolve().parents[1] / 'data' / 'camera.js'


def samples(archive):
    """Join the six-rater labels to available JPEGs, preserving separate camera IDs."""
    workbook = ZipFile(BytesIO(archive.read(
        'NYSDOT_quantitative_content_analysis/NYSDOT_ICR_Example.xlsx')))
    table = [''.join(e.itertext()) for e in ElementTree.fromstring(
        workbook.read('xl/sharedStrings.xml'))]
    files = {Path(n).name: n for n in archive.namelist()
             if n.endswith('.jpg') and not n.startswith('_')}
    for idx in (7, 6, 5, 4):
        sheet = ElementTree.fromstring(workbook.read(f'xl/worksheets/sheet{idx}.xml'))
        for row in sheet.findall('.//{*}row'):
            cells = {}
            for cell in row.findall('{*}c'):
                v = cell.find('{*}v')
                if v is not None:
                    cells[cell.attrib['r'][0]] = (table[int(v.text)]
                        if cell.attrib.get('t') == 's' else v.text)
            name = cells.get('B', '').replace(':', '_')
            if name not in files:
                continue
            votes = Counter(int(cells[k]) for k in 'CDEFGH'
                            if cells.get(k, '') in ['1', '2', '3', '4', '5', '6'])
            label, count = votes.most_common(1)[0]
            if count >= 4 and label in (3, 4):
                camera = name.split('Skyline_')[1].split('_')[0]
                yield name, archive.read(files[name]), int(label == 3), count, camera


def features(data):
    """Use only scene pixels, excluding weather, camera and time annotations."""
    image = np.asarray(Image.open(BytesIO(data)).convert('RGB')).astype(float) / 255
    h, w = image.shape[:2]
    assert h == 439 and w >= 426
    a = image[h-295:h-16, w//2-192:w//2+192]
    result = []
    for area in (a[40:], a[135:], a[40:, 90:-90]):
        rgb = area[::2, ::2, :]
        y = rgb @ np.array([.299, .587, .114])
        s = rgb.max(axis=2) - rgb.min(axis=2)
        result.extend([y.mean(), y.std(), s.mean(), s.std(),
                       abs(rgb[:, :, 0]-rgb[:, :, 2]).mean()])
        for cut in (.06, .18, .36, .56, .75, .9):
            result.append((y < cut).mean())
        for t in (1, 4, 12):
            dx = abs(y[t:, t:] - y[t:, :-t])
            dy = abs(y[t:, t:] - y[:-t, t:])
            result.extend([dx.mean(), dy.mean(), dx.std(), dy.std(),
                           (dx > .15).mean(), (dy > .15).mean(),
                           dx.mean() / (dy.mean() + .001)])
    return result


def fit(x, y):
    scale = StandardScaler().fit(x)
    model = LogisticRegression(C=.03, class_weight='balanced', max_iter=1000)
    model.fit(scale.transform(x), y)
    coef = model.coef_[0] / scale.scale_
    return dict(w=coef.round(10).tolist(), b=round(float(model.intercept_[0] - coef @ scale.mean_), 10))


def train(archive):
    records = list(samples(archive))
    x = np.array([features(r[1]) for r in records])
    y = np.array([r[2] for r in records])
    sites = np.array([r[4] for r in records])
    scores = np.zeros(len(records))
    folds = {}
    for site in sorted(set(sites.tolist())):
        mask = sites == site
        m = fit(x[~mask], y[~mask])
        scores[mask] = 1 / (1 + np.exp(-(x[mask] @ m['w'] + m['b'])))
        m['matrix'] = confusion_matrix(y[mask], scores[mask] >= .5).tolist()
        print(site, m['matrix'])
        folds[site] = m
    overall = confusion_matrix(y, scores >= .5).tolist()
    print('Dry, wet / true rows, predicted columns', overall)
    # Show one example from each cell of the cross-camera confusion matrix.
    cases = []
    for actual, decision in [(1, 1), (0, 0), (1, 0), (0, 1)]:
        which = np.where((y == actual) & ((scores >= .5) == decision))[0]
        # Cases away from 0.5 are more reproducible across browser JPEG decoders.
        i = max(which, key=lambda j: abs(scores[j] - .5))
        name, data, label, votes, site = records[i]
        print(name, label, votes, round(scores[i], 3))
        cases.append(dict(name=name, camera=site, wet=label, votes=votes,
                          jpeg=base64.b64encode(data).decode('ascii')))
    return dict(models=folds, all=fit(x, y), samples=cases, matrix=overall)


if __name__ == '__main__':
    source = (Path(sys.argv[1]) if len(sys.argv) > 1 else
              BytesIO(urlopen(ARCHIVE, timeout=180).read()))
    with ZipFile(source) as bundle:
        result = train(bundle)
    credit = ('// Sutter et al. (2023) / NYSDOT. CC BY 4.0. '
              'https://doi.org/10.5281/zenodo.8370665\n')
    OUT.write_text(credit + 'const CAMERA = ' + json.dumps(result, separators=(',', ':')) +
                   ';\nif (typeof module !== "undefined") module.exports = CAMERA;\n',
                   encoding='utf-8')
