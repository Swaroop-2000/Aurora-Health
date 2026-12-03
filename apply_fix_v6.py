import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# Replace updateUserProfile completely
old_func = re.compile(r'const updateUserProfile = async \(profile: UserProfile\) => \{.*?try \{.*?console\.error\("Error updating user profile in Firebase:", err\);\s*\}\s*return updatedSleepLogs;\s*\}\);.*?\}', re.DOTALL)

new_func = """const updateUserProfile = async (profile: UserProfile) => {
      setUserProfile(profile);
      
      const weightNum = parseFloat(profile.weight);
      let calculatedGoal = dailyGoal;
      if (!isNaN(weightNum) && weightNum > 0) {
        calculatedGoal = Math.round(weightNum * 35);
        if (calculatedGoal < 1500) calculatedGoal = 1500;
        if (calculatedGoal > 4000) calculatedGoal = 4000;
        setDailyGoal(calculatedGoal);
      }
      
      const todayStr = getLocalDateString();
      
      setSleepLogs(currentLogs => {
        let changedSleep = false;
        
        // Find all existing logs for today
        const existingLogsForToday = currentLogs.filter(l => l.date === todayStr);
        let finalLogs = currentLogs.filter(l => l.date !== todayStr);
        
        if (existingLogsForToday.length > 0) {
          changedSleep = true;
          // Take the most recent one and update its schedule target, deleting any duplicates
          const mostRecent = existingLogsForToday[0];
          const updatedLog = {
            ...mostRecent,
            targetBedTime: profile.bedTime || '10:30 PM',
            targetWakeTime: profile.wakeUpTime || '06:30 AM'
          };
          finalLogs = [updatedLog, ...finalLogs];
        } else {
          finalLogs = currentLogs;
        }
        
        try {
          if (changedSleep) {
            queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal, sleepLogs: finalLogs });
          } else {
            queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal });
          }
        } catch (err) {
          console.error("Error updating user profile in Firebase:", err);
        }
        
        return finalLogs;
      });
    }"""

if old_func.search(gc_content):
    gc_content = old_func.sub(new_func, gc_content, 1)
    with open(gc_path, 'w', encoding='utf-8') as f:
        f.write(gc_content)
    print("SUCCESS: Replaced updateUserProfile to merge duplicates")
else:
    print("ERROR: Could not find updateUserProfile")
