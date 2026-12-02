const p=`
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
`;function u(){const n=new Uint8Array(24e3);let e=0,s=!1;return{write(r){const t=Math.min(r.length,24e3-e);return n.set(r.subarray(0,t),e),e+=t,s||=t!==r.length,r.length},text(){return new TextDecoder().decode(n.subarray(0,e))},truncated(){return s}}}function _(n,e,s,r,t){return{...n,output:e,stderr:s,error:n.error,outputTruncated:r||t}}function y(n){const e=[],s=new Set,r=t=>{t&&!s.has(t)&&(s.add(t),e.push(t))};for(const t of String(n??"").split(`
`)){if(!/^(import|from)\s/.test(t))continue;const o=t.split("#")[0].trim();if(o.startsWith("import "))for(const a of o.slice(7).split(",")){const i=/^[A-Za-z_][\w.]*/.exec(a.trim())?.[0];i&&r(i)}else{const a=/^from\s+([A-Za-z_][\w.]*)\s+import\s+/.exec(o)?.[1];a&&r(a)}}return e}let d=null,f=null;self.onmessage=async n=>{try{if(!d){const c=new URL("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/"),l=await(await import(new URL("pyodide.mjs",c).href)).loadPyodide({indexURL:c.href}),m=l.runPython(p);d=l,f=m,self.postMessage({kind:"ready"})}const e=d,s=f;if(!e||!s)throw new Error("Pyodide failed to initialise.");const r=n.data??{},t=u(),o=u();e.setStdin({stdin:()=>{}});const a={write:c=>c.length};e.setStdout(a),e.setStderr(a),await e.loadPackagesFromImports(r.source);for(const c of y(r.source))try{e.runPython(`import ${c}`)}catch{}e.setStdout({write:t.write}),e.setStderr({write:o.write}),self.postMessage({kind:"started"});const i=JSON.parse(s(r.source,r.trace,r.checks??""));e.runPython("import sys; sys.stdout.flush(); sys.stderr.flush()"),self.postMessage({kind:"result",result:_(i,t.text(),o.text(),t.truncated(),o.truncated())})}catch(e){self.postMessage({kind:"failure",message:String(e)})}};
