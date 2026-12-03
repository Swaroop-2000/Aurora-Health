import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# 1. Handle midnight wipe
old_1 = r"// 1. Handle midnight wipe if it's a new day or forced wipe\n        if (false) {"
new_1 = r"// 1. Handle midnight wipe if it's a new day or forced wipe\n        if ((isNewDay || data._forceMidnightWipe) && lastWipedDateRef.current !== todayStr) {\n          lastWipedDateRef.current = todayStr;"

if old_1 in gc_content:
    gc_content = gc_content.replace(old_1, new_1)
    print("Fixed 1")
else:
    print("FAILED 1")

# 2. ensureCorrectDay
old_2 = r"const ensureCorrectDay = () => {\n    const todayStr = getLocalDateString();\n    if (dbDateRef.current && dbDateRef.current !== getLocalDateString()) {"
new_2 = r"const ensureCorrectDay = () => {\n    const todayStr = getLocalDateString();\n    if (dbDateRef.current && dbDateRef.current !== todayStr) {"

# Wait, ensureCorrectDay is:
#     if (dbDateRef.current && dbDateRef.current !== getLocalDateString()) {
# This is actually perfectly fine. Wait, is it?
# In ensureCorrectDay: `if (dbDateRef.current && dbDateRef.current !== getLocalDateString()) {`
# This works fine to detect a new day!

# What about AppState?
old_3 = r"const subscription = AppState.addEventListener('change', nextAppState => {\n      if (nextAppState === 'active') {\n        const todayStr = getLocalDateString();\n        if (false) {"
new_3 = r"const subscription = AppState.addEventListener('change', nextAppState => {\n      if (nextAppState === 'active') {\n        const todayStr = getLocalDateString();\n        if (dbDateRef.current && dbDateRef.current !== todayStr) {"

if old_3 in gc_content:
    gc_content = gc_content.replace(old_3, new_3)
    print("Fixed 3")
else:
    print("FAILED 3")

with open(gc_path, 'w', encoding='utf-8') as f:
    f.write(gc_content)
