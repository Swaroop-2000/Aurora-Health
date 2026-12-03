import re

# 1. Update GlobalContext.tsx
gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# Add to interface
gc_content = gc_content.replace(
    "  bedTime?: string;\n  wakeTime?: string;\n}",
    "  bedTime?: string;\n  wakeTime?: string;\n  targetBedTime?: string;\n  targetWakeTime?: string;\n}"
)

# Update logSleep
logsleep_old = """    const newLog: SleepLog = {
      id: Date.now().toString(),
      date: getLocalDateString(),
      hours,
    };"""
logsleep_new = """    const newLog: SleepLog = {
      id: Date.now().toString(),
      date: getLocalDateString(),
      hours,
      targetBedTime: userProfile?.bedTime || '10:30 PM',
      targetWakeTime: userProfile?.wakeUpTime || '06:30 AM'
    };"""
gc_content = gc_content.replace(logsleep_old, logsleep_new)

# Update updateUserProfile
updateprofile_old = """  const updateUserProfile = async (profile: UserProfile) => {
    setUserProfile(profile);
    
    // Calculate smart daily hydration goal"""
updateprofile_new = """  const updateUserProfile = async (profile: UserProfile) => {
    setUserProfile(profile);
    
    // If the schedule changed, update today's sleep log target
    const todayStr = getLocalDateString();
    let updatedSleepLogs = [...sleepLogs];
    let changedSleep = false;
    const todayLogIndex = updatedSleepLogs.findIndex(l => l.date === todayStr);
    if (todayLogIndex >= 0) {
      updatedSleepLogs[todayLogIndex] = {
        ...updatedSleepLogs[todayLogIndex],
        targetBedTime: profile.bedTime || '10:30 PM',
        targetWakeTime: profile.wakeUpTime || '06:30 AM'
      };
      setSleepLogs(updatedSleepLogs);
      changedSleep = true;
    }
    
    // Calculate smart daily hydration goal"""
gc_content = gc_content.replace(updateprofile_old, updateprofile_new)

# Update Firebase queue call in updateUserProfile
queue_old = """      try {
        const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
        queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal });
      } catch (err) {"""
queue_new = """      try {
        const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
        if (changedSleep) {
          queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal, sleepLogs: updatedSleepLogs });
        } else {
          queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal });
        }
      } catch (err) {"""
gc_content = gc_content.replace(queue_old, queue_new)

with open(gc_path, 'w', encoding='utf-8') as f:
    f.write(gc_content)

# 2. Update app/sleep.tsx
sleep_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\app\sleep.tsx'
with open(sleep_path, 'r', encoding='utf-8') as f:
    sleep_content = f.read()

sleep_old = "<Text className=\"text-textMuted text-xs mt-1\">Target: {userProfile?.bedTime || '10:30 PM'} - {userProfile?.wakeUpTime || '06:30 AM'}</Text>"
sleep_new = "<Text className=\"text-textMuted text-xs mt-1\">Target: {log.targetBedTime || userProfile?.bedTime || '10:30 PM'} - {log.targetWakeTime || userProfile?.wakeUpTime || '06:30 AM'}</Text>"
sleep_content = sleep_content.replace(sleep_old, sleep_new)

with open(sleep_path, 'w', encoding='utf-8') as f:
    f.write(sleep_content)

print("Done replacing.")
