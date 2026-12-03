import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# Find the part in onSnapshot where it sets sleepLogs:
# It's usually something like:
# if (JSON.stringify(data.sleepLogs || []) !== JSON.stringify(sleepLogsRef.current)) { setSleepLogs(...) }

# We will just patch the beginning of onSnapshot where we process `data`

patch_code = """          dbDateRef.current = data.lastUpdatedDate || todayStr;
          
          let shouldUpdateDb = false;
          let dbUpdates: any = {};
          
          // DEDUPLICATE SLEEP LOGS AUTOMATICALLY ON LOAD
          if (data.sleepLogs && Array.isArray(data.sleepLogs)) {
            let deduped = [];
            let seen = set();
            let changed = false;
            for (let i = 0; i < data.sleepLogs.length; i++) {
              let log = data.sleepLogs[i];
              if (!seen.has(log.date)) {
                deduped.push(log);
                seen.add(log.date);
              } else {
                changed = true;
              }
            }
            if (changed) {
              data.sleepLogs = deduped;
              shouldUpdateDb = true;
              dbUpdates.sleepLogs = deduped;
            }
          }
"""

# Wait, `seen = set()` is python, I need JS: `let seen = new Set();`
patch_code_js = """          dbDateRef.current = data.lastUpdatedDate || todayStr;
          
          let shouldUpdateDb = false;
          let dbUpdates: any = {};
          
          // DEDUPLICATE SLEEP LOGS AUTOMATICALLY ON LOAD
          if (data.sleepLogs && Array.isArray(data.sleepLogs)) {
            let deduped: any[] = [];
            let seen = new Set();
            let changed = false;
            for (let i = 0; i < data.sleepLogs.length; i++) {
              let log = data.sleepLogs[i];
              if (!seen.has(log.date)) {
                deduped.push(log);
                seen.add(log.date);
              } else {
                changed = true;
              }
            }
            if (changed) {
              data.sleepLogs = deduped;
              shouldUpdateDb = true;
              dbUpdates.sleepLogs = deduped;
            }
          }
"""

old_target = """          dbDateRef.current = data.lastUpdatedDate || todayStr;
  
          console.log(`[GlobalContext] onSnapshot FIRED. fromCache: ${docSnap.metadata.fromCache}, pendingWrites: ${docSnap.metadata.hasPendingWrites}, meals: ${data.meals?.length}, habits: ${data.habits?.length}`); let shouldUpdateDb = false;
          let dbUpdates: any = {};"""

# Use regex to find old_target
import re
target_regex = re.compile(r'dbDateRef\.current = data\.lastUpdatedDate \|\| todayStr;.*?let dbUpdates: any = \{\};', re.DOTALL)

if target_regex.search(gc_content):
    gc_content = target_regex.sub(patch_code_js.replace("\\", "\\\\"), gc_content, 1)
    with open(gc_path, 'w', encoding='utf-8') as f:
        f.write(gc_content)
    print("SUCCESS: Added deduplication to onSnapshot")
else:
    print("ERROR: Target not found")
