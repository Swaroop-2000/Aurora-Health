import re

dash_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\app\(tabs)\dashboard.tsx'
with open(dash_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Replace the specific Text block
old_text = r'<Text className="text-purple-400 font-bold text-xl">{habitProgress}%</Text>'
new_text = r"""<Text 
                  className="text-purple-400 font-bold text-lg text-center" 
                  adjustsFontSizeToFit 
                  numberOfLines={1}
                >{habitProgress}%</Text>"""

if old_text in content:
    content = content.replace(old_text, new_text)
    
    # Also add px-1 to the View to give it breathing room
    old_view = r'<View className="items-center justify-center mr-4 w-16 h-16 rounded-full border-[3px] border-purple-500/20 bg-purple-500/10 shadow-[0_0_15px_rgba(168,85,247,0.2)]">'
    new_view = r'<View className="items-center justify-center mr-4 w-16 h-16 rounded-full border-[3px] border-purple-500/20 bg-purple-500/10 shadow-[0_0_15px_rgba(168,85,247,0.2)] px-1">'
    content = content.replace(old_view, new_view)
    
    with open(dash_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("SUCCESS")
else:
    print("ERROR: old text not found")
