import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

old_block = """          const loadedProfile = data.profile || data.userProfile || null;
          setUserProfile(loadedProfile);
          setSleepLogs((data.sleepLogs ?? []).map((l: any) => ({
            ...l,
            targetBedTime: l.targetBedTime || loadedProfile?.bedTime || '10:30 PM',
            targetWakeTime: l.targetWakeTime || loadedProfile?.wakeUpTime || '06:30 AM'
          })));"""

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

if old_block in gc_content:
    gc_content = gc_content.replace(old_block, new_block)
    with open(gc_path, 'w', encoding='utf-8') as f:
        f.write(gc_content)
    print("Successfully replaced block.")
else:
    print("Could not find the block to replace!")
