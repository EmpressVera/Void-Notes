import json, subprocess, tempfile, sys, ast, time
from pathlib import Path
def run(data):
    code=data['code']
    ast.parse(code)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        p=Path(tmp)
        (p/'block.py').write_text(code,encoding='utf8')
        (p/'stdin').write_text(data.get('stdin',''),encoding='utf8')
        with open(p/'stdin','rb') as inp, open(p/'out','wb') as out:
            proc=subprocess.Popen([sys.executable,'-I','-X','utf8','-u','block.py'],cwd=tmp,creationflags=subprocess.CREATE_NO_WINDOW,stdin=inp,stdout=out,stderr=out)
            end=time.monotonic()+20
            while proc.poll() is None:
                if time.monotonic()>end or (p/'out').stat().st_size>256000:
                    proc.kill()
                    proc.wait()
                    raise ValueError("Stopped at 20 seconds or 256 KB of output.")
                time.sleep(.04)
        with open(p/'out','rb') as f:
            return {'output':f.read(256000).decode('utf8','replace'),'exit':proc.returncode}

try: print(json.dumps(run(json.load(sys.stdin))))
except Exception as e: print(json.dumps(dict(exit=1,output=str(e))))
