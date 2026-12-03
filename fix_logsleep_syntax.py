import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

old_str = """        return finalLogs;
      });
    } catch (err) {
      console.error("Error updating sleep logs in Firebase:", err);
    }
  };"""

new_str = """        return finalLogs;
      });
  };"""

if old_str in gc_content:
    gc_content = gc_content.replace(old_str, new_str)
    with open(gc_path, 'w', encoding='utf-8') as f:
        f.write(gc_content)
    print("SUCCESS: Fixed logSleep syntax error")
else:
    print("ERROR: Could not find syntax error block")
