"""Run every browser regression suite with the same Python interpreter."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent
for suite in sorted(root.glob('*.py')):
    if suite.name == Path(__file__).name or suite.name.startswith('_'):
        continue
    print('Running', suite.name, flush=True)
    subprocess.run([sys.executable, '-u', str(suite)], cwd=root.parent, check=True)
