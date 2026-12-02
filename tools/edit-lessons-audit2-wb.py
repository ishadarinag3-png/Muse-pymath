# edit-lessons-audit2-wb.py -- Worker B lesson-data honesty fixes.
# Every replacement asserts exactly one occurrence; aborts otherwise.
# Run from the repo root: python3 tools/edit-lessons-audit2-wb.py
import sys

def replace(text, old, new, label):
    n = text.count(old)
    assert n == 1, f"{label}: expected 1 occurrence, found {n}"
    return text.replace(old, new)

py_path = "src/data/lessons-python.ts"
ml_path = "src/data/lessons-ml.ts"
py = open(py_path, encoding="utf-8").read()
ml = open(ml_path, encoding="utf-8").read()

# ---------- python-text-files (item 4a) ----------
# (1) Comment out the shelve lines in the starter code (verified with real
# Pyodide 0.27.7: `import shelve` raises ModuleNotFoundError: No module
# named 'dbm'; the commented form prints exactly the new documented output).
py = replace(py,
    r'''# Own-computer only: the lines below do NOT run in the browser lab — the lab has no shelf store (Pyodide removed the dbm module shelve needs). Run them on your own computer.\nimport shelve\n\nwith shelve.open(\"scores\") as shelf:\n    shelf[\"amar\"] = [72, 85, 68]\n\nwith shelve.open(\"scores\") as shelf:\n    print(shelf[\"amar\"])''',
    r'''# Own-computer only: the lines below are commented out because they do NOT run in the browser lab — the lab has no shelf store (Pyodide removed the dbm module shelve needs). Uncomment them to run on your own computer.\n# import shelve\n\n# with shelve.open(\"scores\") as shelf:\n#     shelf[\"amar\"] = [72, 85, 68]\n\n# with shelve.open(\"scores\") as shelf:\n#     print(shelf[\"amar\"])''',
    "text-files code shelve block")
# (2) Documented output is now the lab output.
py = replace(py,
    r'''"output": "ਗਣਿਤ and Python\n[72, 85, 68]"''',
    r'''"output": "ਗਣਿਤ and Python"''',
    "text-files output")
# (3) Theory: a run no longer starts with a fresh filesystem (warm worker).
py = replace(py,
    "A fresh browser coding run starts with a fresh temporary filesystem for these examples.",
    "The lab file system starts empty when Python loads, and a file written in one run is still there in the next run until execution is stopped or the page is refreshed.",
    "text-files theory EN filesystem")
py = replace(py,
    "ਇਨ੍ਹਾਂ ਉਦਾਹਰਨਾਂ ਲਈ Browser ਵਿੱਚ ਹਰ ਨਵੀਂ Run ਨਵੀਂ ਅਸਥਾਈ Filesystem ਨਾਲ ਸ਼ੁਰੂ ਹੁੰਦੀ ਹੈ।",
    "Lab ਦਾ File System Python ਲੋਡ ਹੋਣ ਉੱਤੇ ਖਾਲੀ ਸ਼ੁਰੂ ਹੁੰਦਾ ਹੈ; ਇੱਕ Run ਵਿੱਚ ਲਿਖੀ ਫ਼ਾਈਲ ਅਗਲੀ Run ਵਿੱਚ ਵੀ ਰਹਿੰਦੀ ਹੈ, ਜਦੋਂ ਤੱਕ ਕੋਡ ਰੁਕਦਾ ਨਹੀਂ ਜਾਂ Page Refresh ਨਹੀਂ ਹੁੰਦਾ।",
    "text-files theory PA filesystem")
# (4) Shelve code note: the shown output is now the lab output, not the shelve run.
py = replace(py,
    "This shelve part is own-computer code: it does not run in the browser lab, because the lab has no shelf store (Pyodide removed the dbm module that shelve needs). It was run on this machine and the output shown is the real output of that run.",
    "The shelve lines below are commented out: they are own-computer code and do not run in the browser lab, because the lab has no shelf store (Pyodide removed the dbm module that shelve needs). Uncomment them to run on your own computer; the output shown is the lab output of the runnable part above.",
    "text-files codeNotes[8] EN")
py = replace(py,
    "ਇਹ shelve ਵਾਲਾ ਹਿੱਸਾ ਆਪਣੇ Computer ਲਈ Code ਹੈ: ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦਾ, ਕਿਉਂਕਿ Lab ਵਿੱਚ Shelf Store ਨਹੀਂ ਹੈ (Pyodide ਨੇ dbm Module ਹਟਾ ਦਿੱਤਾ ਹੈ ਜਿਸ ਦੀ shelve ਨੂੰ ਲੋੜ ਹੈ)। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ ਅਤੇ ਦਿਖਾਈ ਗਈ Output ਉਸੇ Run ਦੀ ਅਸਲੀ Output ਹੈ।",
    "ਹੇਠਲੀਆਂ shelve ਲਾਈਨਾਂ Comment ਕੀਤੀਆਂ ਹੋਈਆਂ ਹਨ: ਇਹ ਆਪਣੇ Computer ਲਈ Code ਹਨ ਅਤੇ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀਆਂ, ਕਿਉਂਕਿ Lab ਵਿੱਚ Shelf Store ਨਹੀਂ ਹੈ (Pyodide ਨੇ dbm Module ਹਟਾ ਦਿੱਤਾ ਹੈ ਜਿਸ ਦੀ shelve ਨੂੰ ਲੋੜ ਹੈ)। ਆਪਣੇ Computer ਉੱਤੇ ਚਲਾਉਣ ਲਈ ਉਨ੍ਹਾਂ ਤੋਂ # ਹਟਾਓ; ਦਿਖਾਈ ਗਈ Output ਉੱਪਰਲੇ ਚੱਲਣ ਵਾਲੇ ਹਿੱਸੇ ਦੀ Lab Output ਹੈ।",
    "text-files codeNotes[8] PA")

# ---------- python-matplotlib (item 4b: loader now loads matplotlib) ----------
py = replace(py,
    "Honest lab note: matplotlib is NOT loaded in the browser PythonLab, so the plotting code in this lesson runs on the learner's own computer, where matplotlib is installed; it will not run in the lab.",
    "Honest lab note: the browser PythonLab now loads matplotlib, so the plotting code in this lesson runs in the lab as well as on the learner's own computer, where matplotlib is installed.",
    "matplotlib theory EN note")
py = replace(py,
    "That text bar chart DOES run in the lab, and it is the runnable version of this lesson everywhere.",
    "That text bar chart also runs in the lab, and it is the no-library version of this lesson.",
    "matplotlib theory EN text chart")
py = replace(py,
    "ਇਮਾਨਦਾਰ Lab ਨੋਟ: matplotlib Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦਾ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ Plotting Code ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ, ਜਿੱਥੇ matplotlib Install ਹੈ; ਇਹ Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲੇਗਾ।",
    "ਇਮਾਨਦਾਰ Lab ਨੋਟ: Browser PythonLab ਹੁਣ matplotlib Load ਕਰਦਾ ਹੈ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ Plotting Code Lab ਵਿੱਚ ਵੀ ਚੱਲਦਾ ਹੈ ਅਤੇ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ, ਜਿੱਥੇ matplotlib Install ਹੈ।",
    "matplotlib theory PA note")
py = replace(py,
    "ਉਹ Text Bar Chart Lab ਵਿੱਚ ਚੱਲਦਾ ਹੈ, ਅਤੇ ਇਹ ਇਸ Lesson ਦਾ ਹਰ ਥਾਂ ਚੱਲਣ ਵਾਲਾ Version ਹੈ।",
    "ਉਹ Text Bar Chart Lab ਵਿੱਚ ਵੀ ਚੱਲਦਾ ਹੈ, ਅਤੇ ਇਹ ਇਸ Lesson ਦਾ ਬਿਨਾਂ Library ਵਾਲਾ Version ਹੈ।",
    "matplotlib theory PA text chart")
py = replace(py,
    "This code runs on your own computer, where matplotlib is installed; matplotlib is NOT loaded in the browser PythonLab.",
    "This code runs in the browser PythonLab, which loads matplotlib, and on your own computer, where matplotlib is installed.",
    "matplotlib codeNotes[1] EN")
py = replace(py,
    "ਇਹ Code ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ, ਜਿੱਥੇ matplotlib Install ਹੈ; matplotlib Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦਾ।",
    "ਇਹ Code Browser PythonLab ਵਿੱਚ ਚੱਲਦਾ ਹੈ, ਜੋ matplotlib Load ਕਰਦਾ ਹੈ, ਅਤੇ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ, ਜਿੱਥੇ matplotlib Install ਹੈ।",
    "matplotlib codeNotes[1] PA")
py = replace(py,
    "matplotlib is NOT loaded in the browser PythonLab, so this plotting code runs on your own computer; the pure-stdlib text bar chart is the version that runs in the lab.",
    "matplotlib loads in the browser PythonLab, so this plotting code runs in the lab as well as on your own computer; the pure-stdlib text bar chart is the version that needs no library at all.",
    "matplotlib summary EN")
py = replace(py,
    "matplotlib Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦਾ, ਇਸ ਲਈ ਇਹ Plotting Code ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ; Pure-stdlib Text Bar Chart ਉਹ Version ਹੈ ਜੋ Lab ਵਿੱਚ ਚੱਲਦਾ ਹੈ।",
    "matplotlib Browser PythonLab ਵਿੱਚ Load ਹੁੰਦਾ ਹੈ, ਇਸ ਲਈ ਇਹ Plotting Code Lab ਵਿੱਚ ਵੀ ਚੱਲਦਾ ਹੈ ਅਤੇ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ; Pure-stdlib Text Bar Chart ਉਹ Version ਹੈ ਜਿਸ ਨੂੰ ਕਿਸੇ Library ਦੀ ਲੋੜ ਨਹੀਂ।",
    "matplotlib summary PA")

# ---------- python-pillow-images (item 4b: loader now loads Pillow) ----------
py = replace(py,
    "Resize, draw on and save an image with Pillow on your own computer, and explain why that code cannot run in the lab.",
    "Resize, draw on and save an image with Pillow in the lab, and explain why opening your own picture files still needs your own computer.",
    "pillow objectives[1] EN")
py = replace(py,
    "ਆਪਣੇ Computer ਉੱਤੇ Pillow ਨਾਲ ਤਸਵੀਰ Resize ਕਰੋ, ਉਸ ਉੱਤੇ Draw ਕਰੋ ਅਤੇ Save ਕਰੋ, ਅਤੇ ਸਮਝਾਓ ਕਿ ਉਹ Code Lab ਵਿੱਚ ਕਿਉਂ ਨਹੀਂ ਚੱਲ ਸਕਦਾ।",
    "Lab ਵਿੱਚ Pillow ਨਾਲ ਤਸਵੀਰ Resize ਕਰੋ, ਉਸ ਉੱਤੇ Draw ਕਰੋ ਅਤੇ Save ਕਰੋ, ਅਤੇ ਸਮਝਾਓ ਕਿ ਆਪਣੀਆਂ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਣ ਲਈ ਅਜੇ ਵੀ ਆਪਣਾ Computer ਕਿਉਂ ਚਾਹੀਦਾ ਹੈ।",
    "pillow objectives[1] PA")
py = replace(py,
    "Pillow is not loaded in the browser lab, and the lab has no image files to open, so every real image step in this lesson runs on your own computer.",
    "Pillow is loaded in the browser lab, so the image steps in the code below run in the lab; opening your own picture files still needs your own computer, where the files live.",
    "pillow intro EN")
py = replace(py,
    "Pillow Browser Lab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਅਤੇ Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ ਹਰ ਅਸਲ ਤਸਵੀਰ ਕਦਮ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ।",
    "Pillow Browser Lab ਵਿੱਚ Load ਹੁੰਦੀ ਹੈ, ਇਸ ਲਈ ਹੇਠਾਂ ਦਿੱਤੇ Code ਦੇ ਤਸਵੀਰ ਕਦਮ Lab ਵਿੱਚ ਚੱਲਦੇ ਹਨ; ਆਪਣੀਆਂ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਣ ਲਈ ਅਜੇ ਵੀ ਆਪਣਾ Computer ਚਾਹੀਦਾ ਹੈ, ਜਿੱਥੇ ਫ਼ਾਈਲਾਂ ਹਨ।",
    "pillow intro PA")
py = replace(py,
    "Honest lab note, stated plainly: Pillow is NOT loaded in the browser PythonLab, so the code below does NOT run in the lab. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run. Run it on your own computer after pip install Pillow, and save the result as a PNG file.",
    "Honest lab note, stated plainly: Pillow IS loaded in the browser PythonLab, so the code below runs in the lab. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run. You can also run it on your own computer after pip install Pillow, and save the result as a PNG file.",
    "pillow theory EN note")
py = replace(py,
    "ਇਮਾਨਦਾਰ Lab ਨੋਟ, ਸਾਫ਼ ਕਿਹਾ: Pillow Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਇਸ ਲਈ ਹੇਠਾਂ ਦਿੱਤਾ Code Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦਾ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ। ਇਸ ਨੂੰ pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਚਲਾਓ, ਅਤੇ ਨਤੀਜਾ PNG ਫ਼ਾਈਲ ਵਜੋਂ Save ਕਰੋ।",
    "ਇਮਾਨਦਾਰ Lab ਨੋਟ, ਸਾਫ਼ ਕਿਹਾ: Pillow Browser PythonLab ਵਿੱਚ Load ਹੁੰਦੀ ਹੈ, ਇਸ ਲਈ ਹੇਠਾਂ ਦਿੱਤਾ Code Lab ਵਿੱਚ ਚੱਲਦਾ ਹੈ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ। ਤੁਸੀਂ ਇਸ ਨੂੰ pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ ਚਲਾ ਸਕਦੇ ਹੋ, ਅਤੇ ਨਤੀਜਾ PNG ਫ਼ਾਈਲ ਵਜੋਂ Save ਕਰੋ।",
    "pillow theory PA note")
py = replace(py,
    "This is own-computer code: Pillow is NOT loaded in the lab, so it does not run there. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run.",
    "This code runs in the browser PythonLab, which loads Pillow. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run.",
    "pillow codeNotes[0] EN")
py = replace(py,
    "ਇਹ ਆਪਣੇ Computer ਦਾ Code ਹੈ: Pillow Lab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਇਸ ਲਈ ਇਹ ਉੱਥੇ ਨਹੀਂ ਚੱਲਦਾ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ।",
    "ਇਹ Code Browser PythonLab ਵਿੱਚ ਚੱਲਦਾ ਹੈ, ਜੋ Pillow Load ਕਰਦੀ ਹੈ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ।",
    "pillow codeNotes[0] PA")
py = replace(py,
    "Do not try from PIL import Image in the lab and expect a picture: Pillow is not loaded there, and the lab has no image files to open. Run Pillow code on your own computer after pip install Pillow.",
    "Do not try Image.open('photo.jpg') in the lab and expect a picture: the lab has no image files to open, so open your own pictures on your own computer after pip install Pillow.",
    "pillow mistake EN")
py = replace(py,
    "Lab ਵਿੱਚ from PIL import Image ਅਜ਼ਮਾ ਕੇ ਤਸਵੀਰ ਮਿਲਣ ਦੀ ਉਮੀਦ ਨਾ ਕਰੋ: Pillow ਉੱਥੇ Load ਨਹੀਂ ਹੁੰਦੀ, ਅਤੇ Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ। Pillow Code pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਚਲਾਓ।",
    "Lab ਵਿੱਚ Image.open('photo.jpg') ਅਜ਼ਮਾ ਕੇ ਤਸਵੀਰ ਮਿਲਣ ਦੀ ਉਮੀਦ ਨਾ ਕਰੋ: Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ, ਇਸ ਲਈ ਆਪਣੀਆਂ ਤਸਵੀਰਾਂ pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਖੋਲ੍ਹੋ।",
    "pillow mistake PA")
py = replace(py,
    "Why can the Pillow code in this lesson not run in the browser lab?",
    "What does the Pillow code in this lesson still need your own computer for?",
    "pillow Q prompt EN")
py = replace(py,
    "ਇਸ Lesson ਦਾ Pillow Code Browser Lab ਵਿੱਚ ਕਿਉਂ ਨਹੀਂ ਚੱਲ ਸਕਦਾ?",
    "ਇਸ Lesson ਦੇ Pillow Code ਲਈ ਆਪਣਾ Computer ਅਜੇ ਕਿਸ ਲਈ ਚਾਹੀਦਾ ਹੈ?",
    "pillow Q prompt PA")
py = replace(py,
    r'''"answer": "Pillow is not loaded in the lab and the lab has no image files"''',
    r'''"answer": "Opening your own picture files"''',
    "pillow Q answer")
py = replace(py,
    "Two reasons: the library is missing, and there are no files to open.",
    "The lab has no picture files of yours to open.",
    "pillow Q hint EN")
py = replace(py,
    "ਦੋ ਕਾਰਨ: Library ਗਾਇਬ ਹੈ, ਅਤੇ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ।",
    "Lab ਕੋਲ ਤੁਹਾਡੀਆਂ ਖੋਲ੍ਹਣ ਵਾਲੀਆਂ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ।",
    "pillow Q hint PA")
py = replace(py,
    "Pillow is not loaded in the browser PythonLab, and the lab has no image files to open. The code runs on your own computer after pip install Pillow.",
    "Pillow loads in the browser PythonLab, so the code in this lesson runs there. Opening your own picture files still needs your own computer, where the files live, after pip install Pillow.",
    "pillow Q solution EN")
py = replace(py,
    "Pillow Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਅਤੇ Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ। Code pip install Pillow ਤੋਂ ਬਾਅਦ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ।",
    "Pillow Browser PythonLab ਵਿੱਚ Load ਹੁੰਦੀ ਹੈ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ Code ਉੱਥੇ ਚੱਲਦਾ ਹੈ। ਆਪਣੀਆਂ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਣ ਲਈ ਅਜੇ ਵੀ ਆਪਣਾ Computer ਚਾਹੀਦਾ ਹੈ, ਜਿੱਥੇ ਫ਼ਾਈਲਾਂ ਹਨ, pip install Pillow ਤੋਂ ਬਾਅਦ।",
    "pillow Q solution PA")

# ---------- ml-setup (item 4b: seaborn is NOT in Pyodide) ----------
# The "no libraries loaded" answer is stale: numpy/pandas/matplotlib do
# load now; only seaborn blocks this lesson (plus the version strings).
ml = replace(ml,
    r'''"answer": "it has no libraries loaded and no network"''',
    r'''"answer": "Seaborn is not available in the browser lab"''',
    "ml-setup Q answer")
ml = replace(ml,
    "The browser lab has no libraries loaded and no network, so NumPy, pandas, Matplotlib and Seaborn cannot run there.",
    "Seaborn is not available in the browser lab's Python (Pyodide), so the import fails there; NumPy, pandas and Matplotlib do load in the lab. Run this lesson on your own computer or in Colab.",
    "ml-setup Q solution EN")
ml = replace(ml,
    "Browser Lab ਵਿੱਚ ਕੋਈ Library Load ਨਹੀਂ ਹੈ ਅਤੇ ਕੋਈ Network ਨਹੀਂ ਹੈ, ਇਸ ਲਈ NumPy, pandas, Matplotlib ਅਤੇ Seaborn ਉੱਥੇ ਨਹੀਂ ਚੱਲ ਸਕਦੇ।",
    "Seaborn Browser Lab ਦੀ Python (Pyodide) ਵਿੱਚ ਉਪਲਬਧ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਉੱਥੇ Import ਅਸਫਲ ਹੁੰਦਾ ਹੈ; NumPy, pandas ਅਤੇ Matplotlib Lab ਵਿੱਚ Load ਹੁੰਦੇ ਹਨ। ਇਹ Lesson ਆਪਣੇ Computer ਉੱਤੇ ਜਾਂ Colab ਵਿੱਚ ਚਲਾਓ।",
    "ml-setup Q solution PA")
# Append the Seaborn honest note as the last codeNotes entry (TF pattern;
# the Lab Hint panel renders only codeNotes[0], so the panel copy in
# PythonLab.tsx is needed too — see SEABORN_LESSON_IDS).
ml = replace(ml,
    '''        "en": "If an import line gives an error, that library is not installed yet: install it before the next lesson.",
        "pa": "ਜੇ Import ਲਾਈਨ Error ਦਿੰਦੀ ਹੈ, ਤਾਂ ਉਹ Library ਅਜੇ Install ਨਹੀਂ ਹੈ: ਅਗਲੇ Lesson ਤੋਂ ਪਹਿਲਾਂ ਇਸ ਨੂੰ Install ਕਰੋ।",
      },''',
    '''        "en": "If an import line gives an error, that library is not installed yet: install it before the next lesson.",
        "pa": "ਜੇ Import ਲਾਈਨ Error ਦਿੰਦੀ ਹੈ, ਤਾਂ ਉਹ Library ਅਜੇ Install ਨਹੀਂ ਹੈ: ਅਗਲੇ Lesson ਤੋਂ ਪਹਿਲਾਂ ਇਸ ਨੂੰ Install ਕਰੋ।",
      },
      {
        "en": "Honest lab note: Seaborn is not available in the browser PythonLab, so this lesson runs on the learner's own computer, where Seaborn is installed; it will not run in the lab.",
        "pa": "ਇਮਾਨਦਾਰ ਲੈਬ ਨੋਟ: Seaborn Browser PythonLab ਵਿੱਚ ਉਪਲਬਧ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਇਹ ਪਾਠ ਆਪਣੇ ਕੰਪਿਊਟਰ ਉੱਤੇ ਚਲਾਓ, ਜਿੱਥੇ Seaborn ਇੰਸਟਾਲ ਹੈ; ਇਹ ਲੈਬ ਵਿੱਚ ਨਹੀਂ ਚੱਲੇਗਾ।",
      },''',
    "ml-setup codeNotes append")

open(py_path, "w", encoding="utf-8").write(py)
open(ml_path, "w", encoding="utf-8").write(ml)
print("OK: all lesson-data replacements applied (each exactly once)")
