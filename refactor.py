import re

file_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Insert queueFirebaseUpdate right after dbDateRef
queue_code = '''  const dbDateRef = useRef<string>('');

  // Centralized flush queue
  const pendingUpdatesRef = useRef<Record<string, any>>({});
  const flushTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const queueFirebaseUpdate = (updates: Record<string, any>) => {
    // Merge into pending
    pendingUpdatesRef.current = { ...pendingUpdatesRef.current, ...updates };
    
    // Clear existing timeout
    if (flushTimeoutRef.current) clearTimeout(flushTimeoutRef.current);
    
    // Debounce flush by 500ms
    flushTimeoutRef.current = setTimeout(async () => {
      const updatesToPush = { ...pendingUpdatesRef.current };
      pendingUpdatesRef.current = {}; // reset
      try {
        const uid = auth.currentUser?.uid;
        if (!uid && deviceId === 'defaultUser') return;
        const userRef = doc(db, 'users', uid || deviceId);
        await updateDoc(userRef, updatesToPush).then(() => console.log('[GlobalContext] Batch updateDoc SUCCEEDED for keys:', Object.keys(updatesToPush)));
      } catch (err) {
        console.error("FIREBASE BATCH WRITE ERROR:", err);
      }
    }, 500);
  };
'''
content = content.replace("  const dbDateRef = useRef<string>('');", queue_code)

# 2. Replace sync operations to use queueFirebaseUpdate
content = re.sub(r'await setDoc\(userRef, \{\s*hydrationAmount:\s*newAmount,\s*hydrationLogs:\s*newLogs\s*\}, \{ merge: true \}\);', r'queueFirebaseUpdate({ hydrationAmount: newAmount, hydrationLogs: newLogs });', content)
content = re.sub(r'await setDoc\(userRef, \{ sleepLogs: cleanLogs \}, \{ merge: true \}\);', r'queueFirebaseUpdate({ sleepLogs: cleanLogs });', content)
content = re.sub(r'await updateDoc\(userRef, \{ habits: newHabits \}\);', r'queueFirebaseUpdate({ habits: newHabits });', content)
content = re.sub(r"await setDoc\(userRef, \{ profile, dailyGoal: calculatedGoal \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal });", content)
content = re.sub(r"await updateDoc\(userRef, \{ meals: newMeals \}\)\.then\(\(\) => console\.log\('\[GlobalContext\] updateDoc meals SUCCEEDED on path ' \+ userRef\.path\)\);", r"queueFirebaseUpdate({ meals: newMeals });", content)
content = re.sub(r"await setDoc\(userRef, \{ dailyGoal: goal \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ dailyGoal: goal });", content)
content = re.sub(r"await setDoc\(userRef, \{ measurementSystem: system \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ measurementSystem: system });", content)
content = re.sub(r"await setDoc\(userRef, \{ notificationsEnabled: enabled \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ notificationsEnabled: enabled });", content)
content = re.sub(r"await setDoc\(userRef, \{ demoMode: val \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ demoMode: val });", content)
content = re.sub(r"await setDoc\(userRef, \{ privacyAnalytics: enabled \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ privacyAnalytics: enabled });", content)
content = re.sub(r"await setDoc\(userRef, \{ healthMemories: safeMemories \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ healthMemories: safeMemories });", content)
content = re.sub(r"await setDoc\(userRef, \{ dismissedNotificationIds: newDismissed \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ dismissedNotificationIds: newDismissed });", content)
content = re.sub(r"await setDoc\(userRef, \{ connectedDevices: newDevices \}, \{ merge: true \}\);", r"queueFirebaseUpdate({ connectedDevices: newDevices });", content)

# 3. Restore and refactor the useEffect
# We need to uncomment the lines starting with '//     const hasDinner =' down to '//   // }, [hydration...'
content = re.sub(r'//     const hasDinner = meals\.some\(m => m\.type === \'Dinner\'\);', r'    const hasDinner = meals.some(m => m.type === \'Dinner\');', content)
content = re.sub(r'//     if \(currentHour >= 12', r'    if (currentHour >= 12', content)
content = re.sub(r'//       addNotif\(\{', r'      addNotif({', content)
content = re.sub(r'//         id:', r'        id:', content)
content = re.sub(r'//         type:', r'        type:', content)
content = re.sub(r'//         title:', r'        title:', content)
content = re.sub(r'//         message:', r'        message:', content)
content = re.sub(r'//         icon:', r'        icon:', content)
content = re.sub(r'//         color:', r'        color:', content)
content = re.sub(r'//       \}\);', r'      });', content)
content = re.sub(r'//     \}', r'    }', content)
content = re.sub(r'//     if \(currentHour >= 18', r'    if (currentHour >= 18', content)
content = re.sub(r'//     healthMemories\.forEach\(\(memory', r'    healthMemories.forEach((memory', content)
content = re.sub(r'//     let achievementsUpdated = false;', r'    let achievementsUpdated = false;', content)
content = re.sub(r'//     const newAchievements = \[\.\.\.achievements\];', r'    const newAchievements = [...achievements];', content)
content = re.sub(r'//     newAchievements\.forEach\(\(badge', r'    newAchievements.forEach((badge', content)
content = re.sub(r'//       if \(!badge\.unlockedAt\) \{', r'      if (!badge.unlockedAt) {', content)
content = re.sub(r'//         const streakVal = currentStreaks\[badge\.requirementType as keyof GlobalStreaks\] \|\| 0;', r'        const streakVal = currentStreaks[badge.requirementType as keyof GlobalStreaks] || 0;', content)
content = re.sub(r'//         if \(streakVal >= badge\.requirementValue\) \{', r'        if (streakVal >= badge.requirementValue) {', content)
content = re.sub(r'//           achievementsUpdated = true;', r'          achievementsUpdated = true;', content)
content = re.sub(r'//           newAchievements\[idx\] = \{ \.\.\.badge, unlockedAt: Date\.now\(\) \};', r'          newAchievements[idx] = { ...badge, unlockedAt: Date.now() };', content)
content = re.sub(r'//     if \(addedAny\) \{', r'    if (addedAny) {', content)
content = re.sub(r'//       setPersistedNotifications\(newNotifs\);', r'      setPersistedNotifications(newNotifs);', content)
content = re.sub(r'//       const userRef = doc\(db, \'users\', currentUser\.uid\);', r'', content)
content = re.sub(r'//       setDoc\(userRef, \{ persistedNotifications: newNotifs \}, \{ merge: true \}\)\.catch\(console\.error\);', r'      queueFirebaseUpdate({ persistedNotifications: newNotifs });', content)
content = re.sub(r'//     if \(achievementsUpdated\) \{', r'    if (achievementsUpdated) {', content)
content = re.sub(r'//       setAchievements\(newAchievements\);', r'      setAchievements(newAchievements);', content)
content = re.sub(r'//       const userRef = doc\(db, \'users\', currentUser\.uid\);', r'', content)
content = re.sub(r'//       setDoc\(userRef, \{ achievements: newAchievements \}, \{ merge: true \}\)\.catch\(console\.error\);', r'      queueFirebaseUpdate({ achievements: newAchievements });', content)
content = re.sub(r'//   // \}, \[hydrationAmount, sleepLogs, habits, meals, healthMemories, dailyGoal, currentUser, persistedNotifications, currentStreaks, achievements\]\);', r'  }, [hydrationAmount, sleepLogs, habits, meals, healthMemories, dailyGoal, currentUser, persistedNotifications, currentStreaks, achievements]);', content)

# Remove any empty lines created
content = re.sub(r'\n\s*\n\s*\n', '\n\n', content)

# Wait, addMeal doesn't have updateStat. 

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print('Success')
