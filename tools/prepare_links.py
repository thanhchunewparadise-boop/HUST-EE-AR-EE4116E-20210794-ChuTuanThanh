"""Optional reproducible import of the S&C Positrol numeric coordinates.

Run python tools/prepare_links.py PATH_TO_XLSX_FOLDER with openpyxl installed.
Only the app's 12 ratings are sampled. See docs/Sources.md for inputs.
"""
import json
from pathlib import Path
import sys

import numpy as np
from openpyxl import load_workbook

LINKS = [str(i)+c for c in "KT" for i in (10, 15, 25, 40, 65, 100)]
DEST = Path(__file__).resolve().parents[1] / "app" / "links.json"


def normalized(rows, col, clearing):
    """Resolve vertical/irregular segments conservatively before resampling."""
    by_i = {}
    for row in rows:
        i, t = row[col:col+2]
        if isinstance(i, (float, int)) and isinstance(t, (float, int)):
            assert i > 0 and t > 0
            combine = max if clearing else min
            by_i[i] = combine(t, by_i.get(i, t))
    x, y = np.array(sorted(by_i.items())).T
    y = np.maximum.accumulate(y[::-1])[::-1] if clearing else np.minimum.accumulate(y)
    # Piecewise linear in log space. Keep the range limits and add knots at
    # the largest time errors until every normalized source point is within 0.5%.
    idx = [0, len(x)-1]
    while True:
        yy = np.interp(np.log(x), np.log(x[idx]), np.log(y[idx]))
        error = np.abs(yy - np.log(y))
        if max(error) < np.log(1.005):
            break
        idx.append(int(np.argmax(error)))
        idx.sort()
    return np.stack([x[idx], y[idx]], axis=1).tolist()


def read(folder):
    data = {link: [] for link in LINKS}
    for number in ("165-6", "165-6-2", "170-6", "170-6-2"):
        book = load_workbook(folder / f"tcc-number-{number}.xlsx", data_only=True)
        rows = list(book.active.values)
        header = next(i for i, row in enumerate(rows) if "15K" in row or "15T" in row)
        for col, rating in enumerate(rows[header]):
            if rating in data:
                data[rating].append(normalized(rows[header+2:], col, number.endswith("-2")))
    for rating, curves in data.items():
        assert len(curves) == 2, rating
        (a, t), (b, u) = [np.array(line).T for line in curves]
        samples = np.union1d(a, b)
        domain = np.log(samples[(samples >= max(a[0], b[0])) & (samples <= min(a[-1], b[-1]))])
        assert np.all(np.interp(domain, np.log(a), np.log(t)) <=
                      np.interp(domain, np.log(b), np.log(u))), rating
    return data


if __name__ == "__main__":
    data = read(Path(sys.argv[1]))
    DEST.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
