# Fable review of phases 3 to 6 (2026-12-28)

REVIEW of gfx/overhaul, 9ab55cb..8291a08' in o and '## Not checked' in o: best=o
elif isinstance(o,dict): [walk(v) for v in o.values()]
elif isinstance(o,list): [walk(v) for v in o]
for l in open(f):
if 'REVIEW of gfx/overhaul, 9ab55cb' in l:
  try: walk(json.loads(l))
  except Exception as e: print(e)
i=best.index('REVIEW of gfx/overhaul');j=best.index('
