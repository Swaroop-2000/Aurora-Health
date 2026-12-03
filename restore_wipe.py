import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# 1. Add lastWipedDateRef
if 'const lastWipedDateRef = useRef<string>(' not in gc_content:
    gc_content = gc_content.replace(
        "const dbDateRef = useRef<string>('');", 
        "const dbDateRef = useRef<string>('');\n  const lastWipedDateRef = useRef<string>('');"
    )

# 2. Re-enable midnight wipe logic
# Find `if (false) {` inside the midnight wipe section
target_comment = r'// 1. Handle midnight wipe if it\'s a new day or forced wipe'
if target_comment in gc_content:
    # Replace the next `if (false) {`
    # We can just split and join to be precise
    parts = gc_content.split(target_comment)
    if len(parts) == 2:
        parts[1] = parts[1].replace('if (false) {', 'if ((isNewDay || data._forceMidnightWipe) && lastWipedDateRef.current !== todayStr) {\n            lastWipedDateRef.current = todayStr;', 1)
        gc_content = parts[0] + target_comment + parts[1]

# 3. Handle ensureCorrectDay Alert block (which was also if (false))
ensure_comment = r'const ensureCorrectDay = () => {'
if ensure_comment in gc_content:
    parts = gc_content.split(ensure_comment)
    if len(parts) == 2:
        # The first `if (false)` inside ensureCorrectDay
        parts[1] = parts[1].replace('if (false) {', 'if (dbDateRef.current && dbDateRef.current !== getLocalDateString()) {', 1)
        gc_content = parts[0] + ensure_comment + parts[1]

# 4. Handle AppState force wipe (which was also if (false))
app_state_comment = r'const subscription = AppState.addEventListener(\'change\', nextAppState => {'
if app_state_comment in gc_content:
    parts = gc_content.split(app_state_comment)
    if len(parts) == 2:
        parts[1] = parts[1].replace('if (false) {', 'if (dbDateRef.current && dbDateRef.current !== todayStr) {', 1)
        gc_content = parts[0] + app_state_comment + parts[1]

with open(gc_path, 'w', encoding='utf-8') as f:
    f.write(gc_content)
    
print("SUCCESS: Re-enabled midnight wipe safely")
