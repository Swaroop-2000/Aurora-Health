import re

# 1. Update GlobalContext.tsx
gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

old_snapshot = """          setUserProfile(data.profile || data.userProfile || null);
          setSleepLogs(data.sleepLogs ?? []);"""
new_snapshot = """          const loadedProfile = data.profile || data.userProfile || null;
          setUserProfile(loadedProfile);
          setSleepLogs((data.sleepLogs ?? []).map((l: any) => ({
            ...l,
            targetBedTime: l.targetBedTime || loadedProfile?.bedTime || '10:30 PM',
            targetWakeTime: l.targetWakeTime || loadedProfile?.wakeUpTime || '06:30 AM'
          })));"""

gc_content = gc_content.replace(old_snapshot, new_snapshot)
with open(gc_path, 'w', encoding='utf-8') as f:
    f.write(gc_content)

# 2. Update app/sleep.tsx
sleep_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\app\sleep.tsx'
with open(sleep_path, 'r', encoding='utf-8') as f:
    sleep_content = f.read()

old_ui = "<Text className=\"text-textMuted text-xs mt-1\">Target: {log.targetBedTime || userProfile?.bedTime || '10:30 PM'} - {log.targetWakeTime || userProfile?.wakeUpTime || '06:30 AM'}</Text>"
new_ui = "<Text className=\"text-textMuted text-xs mt-1\">Target: {log.targetBedTime || '10:30 PM'} - {log.targetWakeTime || '06:30 AM'}</Text>"

sleep_content = sleep_content.replace(old_ui, new_ui)
with open(sleep_path, 'w', encoding='utf-8') as f:
    f.write(sleep_content)

print("Backfill logic applied successfully!")
