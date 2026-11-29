(function(){"use strict";const s=self,d=`
import json
import sys
import traceback
from reprlib import repr as short_repr

def run_student(source, tracing, checks):
    frames = []
    error = ""
    error_line = None
    truncated = False

    def record(frame, event, arg):
        nonlocal truncated
        if frame.f_code.co_filename != "<student>":
            return None
        if event == "line":
            if len(frames) < 100:
                values = dict(list((name, short_repr(value)) for name, value in frame.f_locals.items() if not name.startswith("__"))[:16])
                frames.append({"line": frame.f_lineno, "scope": frame.f_code.co_name, "values": values})
            else:
                truncated = True
                sys.settrace(None)
        return record

    try:
        compiled = compile(source, "<student>", "exec")
        sys.settrace(record if tracing else None)
        namespace = {"__name__": "__main__"}
        exec(compiled, namespace)
        if checks:
            exec(compile(checks, "<project checks>", "exec"), namespace)
    except BaseException as exc:
        error = "".join(traceback.format_exception_only(type(exc), exc)).strip()
        if isinstance(exc, SyntaxError):
            error_line = exc.lineno
        else:
            for entry in traceback.extract_tb(exc.__traceback__):
                if entry.filename == "<student>":
                    error_line = entry.lineno
    finally:
        sys.settrace(None)
    return json.dumps({"error": error, "errorLine": error_line, "trace": frames, "traceTruncated": truncated})

run_student
`;function i(){const r=new Uint8Array(24e3);let n=0,c=!1;return{write(e){const t=Math.min(e.length,24e3-n);return r.set(e.subarray(0,t),n),n+=t,c||=t!==e.length,e.length},text:()=>new TextDecoder().decode(r.subarray(0,n)),truncated:()=>c}}s.onmessage=async({data:o})=>{try{const r=new URL("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/"),e=await(await import(new URL("pyodide.mjs",r).href)).loadPyodide({indexURL:r.href}),t=i(),a=i();e.setStdout({write:t.write}),e.setStderr({write:a.write}),e.setStdin({stdin:()=>{}});const l=e.runPython(d);s.postMessage({kind:"ready"});const u=JSON.parse(l(o.source,o.trace,o.checks??""));e.runPython("import sys; sys.stdout.flush(); sys.stderr.flush()"),l.destroy(),s.postMessage({kind:"result",result:{...u,output:t.text(),error:[a.text().trimEnd(),u.error].filter(Boolean).join(`
`),outputTruncated:t.truncated()||a.truncated()}})}catch(r){s.postMessage({kind:"failure",message:String(r)})}}})();
