import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# Replace updateUserProfile completely
old_func = re.compile(r'const updateUserProfile = async \(profile: UserProfile\) => \{.*?try \{.*?console\.error\("Error updating user profile in Firebase:", err\);\s*\}\s*\}', re.DOTALL)

new_func = """const updateUserProfile = async (profile: UserProfile) => {
      setUserProfile(profile);
      
      // Calculate smart daily hydration goal
      const weightNum = parseFloat(profile.weight);
      let calculatedGoal = dailyGoal;
      if (!isNaN(weightNum) && weightNum > 0) {
        calculatedGoal = Math.round(weightNum * 35);
        if (calculatedGoal < 1500) calculatedGoal = 1500;
        if (calculatedGoal > 4000) calculatedGoal = 4000;
        setDailyGoal(calculatedGoal);
      }
      
      const todayStr = getLocalDateString();
      
      // Use functional state update to guarantee we never use a stale closure of sleepLogs
      setSleepLogs(currentLogs => {
        let changedSleep = false;
        const updatedSleepLogs = currentLogs.map(l => {
          if (l.date === todayStr) {
            changedSleep = true;
            return {
              ...l,
              targetBedTime: profile.bedTime || '10:30 PM',
              targetWakeTime: profile.wakeUpTime || '06:30 AM'
            };
          }
          return l;
        });
        
        try {
          if (changedSleep) {
            queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal, sleepLogs: updatedSleepLogs });
          } else {
            queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal });
          }
        } catch (err) {
          console.error("Error updating user profile in Firebase:", err);
        }
        
        return updatedSleepLogs;
      });
    }"""

if old_func.search(gc_content):
    gc_content = old_func.sub(new_func, gc_content, 1)
    with open(gc_path, 'w', encoding='utf-8') as f:
        f.write(gc_content)
    print("SUCCESS: Replaced updateUserProfile")
else:
    print("ERROR: Could not find updateUserProfile")
