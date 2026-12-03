import re

gc_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(gc_path, 'r', encoding='utf-8') as f:
    gc_content = f.read()

# Replace logSleep completely
old_func = re.compile(r'const logSleep = async \(hours: number, bedTime\?: string, wakeTime\?: string\) => \{.*?queueFirebaseUpdate\(\{ sleepLogs: cleanLogs \}\);\s*\}', re.DOTALL)

new_func = """const logSleep = async (hours: number, bedTime?: string, wakeTime?: string) => {
      if (!ensureCorrectDay()) return;
      
      const todayStr = getLocalDateString();
      
      setSleepLogs(currentLogs => {
        // Find all existing logs for today (in case there are duplicates from earlier bugs)
        const existingLogsForToday = currentLogs.filter(l => l.date === todayStr);
        
        // Remove ALL today's logs from the array so we can cleanly insert just ONE
        let finalLogs = currentLogs.filter(l => l.date !== todayStr);
        
        if (existingLogsForToday.length > 0) {
          // Take the most recent duplicate and update it
          const mostRecent = existingLogsForToday[0];
          const updatedLog = {
            ...mostRecent,
            hours,
            ...(bedTime ? { bedTime } : {}),
            ...(wakeTime ? { wakeTime } : {}),
            targetBedTime: userProfile?.bedTime || '10:30 PM',
            targetWakeTime: userProfile?.wakeUpTime || '06:30 AM'
          };
          finalLogs = [updatedLog, ...finalLogs];
        } else {
          // Create brand new log
          const newLog: SleepLog = {
            id: Date.now().toString(),
            date: todayStr,
            hours,
            targetBedTime: userProfile?.bedTime || '10:30 PM',
            targetWakeTime: userProfile?.wakeUpTime || '06:30 AM'
          };
          if (bedTime) newLog.bedTime = bedTime;
          if (wakeTime) newLog.wakeTime = wakeTime;
          finalLogs = [newLog, ...finalLogs];
        }
        
        // Firebase crashes if any object in the array has an undefined property.
        // Clean all logs to ensure no undefined values from previous failed attempts are saved.
        const cleanLogs = finalLogs.map(log => {
          const cleanLog: any = { ...log };
          Object.keys(cleanLog).forEach(key => {
            if (cleanLog[key] === undefined) {
              delete cleanLog[key];
            }
          });
          return cleanLog;
        });
        
        queueFirebaseUpdate({ sleepLogs: cleanLogs });
        
        return finalLogs;
      });
    }"""

if old_func.search(gc_content):
    gc_content = old_func.sub(new_func, gc_content, 1)
    with open(gc_path, 'w', encoding='utf-8') as f:
        f.write(gc_content)
    print("SUCCESS: Replaced logSleep to merge duplicates")
else:
    print("ERROR: Could not find logSleep")
