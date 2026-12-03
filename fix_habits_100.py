import re

file_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\app\habits.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Target view line
old_view = r'<View className="w-20 h-20 rounded-full border-4 border-white/10 items-center justify-center">'
new_view = r'<View className="w-20 h-20 rounded-full border-4 border-white/10 items-center justify-center px-1">'

# Target text line
old_text = r'<Text className="text-white text-3xl font-bold">{`${progress}%`}</Text>'
new_text = r'<Text className="text-white text-2xl font-bold text-center" adjustsFontSizeToFit numberOfLines={1}>{`${progress}%`}</Text>'

if old_view in content and old_text in content:
    content = content.replace(old_view, new_view)
    content = content.replace(old_text, new_text)
    
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("SUCCESS: Fixed 100% UI in habits screen")
else:
    print("ERROR: old text not found")
