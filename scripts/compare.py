"""Print a platform comparison without exposing device readings."""
from pathlib import Path
import json,sys
files=[Path(x) for x in sys.argv[1:]] or sorted(Path('reports').glob('*.json'))
if not files:sys.exit("Add device reports to reports/ or supply their paths.")
data=[json.loads(f.read_text()) for f in files]
if any(r.get('schema')!=1 or r.get('running') for r in data):sys.exit("Unsupported or unfinished report.")
print('Check',*(r['host'] for r in data),sep='\t')
runs=[{row['id']:row for row in r['rows']} for r in data]
for key in dict.fromkeys(k for run in runs for k in run):
 print(key,*[run.get(key,{}).get('status','not_run') for run in runs],sep='\t')
for r in data:
 print(r['host'],'manual',len(r['manual']),'failed',sum(m['status']=='failed' for m in r['manual']))
