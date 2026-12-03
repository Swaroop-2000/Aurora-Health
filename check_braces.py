import sys

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

open_braces = gc_content.count('{')
close_braces = gc_content.count('}')

print(f"Open: {open_braces}, Close: {close_braces}")
