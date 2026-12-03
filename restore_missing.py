import re

orig_file = r'original_global_context.tsx'
with open(orig_file, 'r', encoding='utf-16') as f:
    orig_content = f.read()

# Extract from "// Hydration" to "    const hasLunch = meals.some(m => m.type === 'Lunch');"
start_str = "    // Hydration"
end_str = "    // Meals"

start_idx = orig_content.find(start_str)
end_idx = orig_content.find(end_str)

if start_idx != -1 and end_idx != -1:
    missing_chunk = orig_content[start_idx:end_idx]
else:
    print("Could not find missing chunk in original file!")
    exit(1)

curr_file = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(curr_file, 'r', encoding='utf-8') as f:
    curr_content = f.read()

insert_point = "    const hasLunch = meals.some(m => m.type === 'Lunch');"
curr_start = curr_content.find(insert_point)

if curr_start != -1:
    new_content = curr_content[:curr_start] + missing_chunk + curr_content[curr_start:]
    with open(curr_file, 'w', encoding='utf-8') as f:
        f.write(new_content)
    print("Successfully restored the missing functionality!")
else:
    print("Could not find insert point in current file!")
