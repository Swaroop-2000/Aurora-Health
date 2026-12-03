import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# Replace with regex to ignore exact whitespace/newlines
pattern = re.compile(r'setUserProfile\(data\.profile \|\| data\.userProfile \|\| null\);\s*setSleepLogs\(data\.sleepLogs \?\? \[\]\);')

new_block = """          const loadedProfile = data.profile || data.userProfile || null;
          setUserProfile(loadedProfile);
          
          let needsFreezeWrite = false;
          const mergedSleepLogs = (data.sleepLogs ?? []).map((l: any) => {
            if (!l.targetBedTime) {
              needsFreezeWrite = true;
              return {
                ...l,
                targetBedTime: loadedProfile?.bedTime || '10:30 PM',
                targetWakeTime: loadedProfile?.wakeUpTime || '06:30 AM'
              };
            }
            return l;
          });
          
          setSleepLogs(mergedSleepLogs);
          
          if (needsFreezeWrite) {
             const freezeRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
             setDoc(freezeRef, { sleepLogs: mergedSleepLogs }, { merge: true });
          }"""

if pattern.search(gc_content):
    gc_content = pattern.sub(new_block, gc_content)
    with open(gc_path, 'w', encoding='utf-8') as f:
        f.write(gc_content)
    print("SUCCESS: REPLACED BLOCK WITH REGEX!")
else:
    print("ERROR: OLD BLOCK NOT FOUND WITH REGEX!")

