import re

file_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

start_marker = "  const currentStreaks = useMemo(() => {"
end_marker = "  const activeNotifications = persistedNotifications"

start_idx = content.find(start_marker)
end_idx = content.find(end_marker)

replacement = '''  const currentStreaks = useMemo(() => {
    const activeCount = habits.filter(h => h.status !== 'paused').length || 1;
    const completeCount = habits.filter(h => h.status === 'completed').length;
    const pastHabitPercentage = Math.round((completeCount / activeCount) * 100);
    const pastCalories = meals.reduce((sum, m) => sum + m.calories, 0);
    
    // Sleep is usually logged for the previous night. If logged today, it counts.
    const hasLoggedSleepToday = sleepLogs.some(log => log.date === dbDateRef.current);

    return {
      hydration: baseStreaks.hydration + (hydrationAmount >= dailyGoal ? 1 : 0),
      sleep: baseStreaks.sleep + (hasLoggedSleepToday ? 1 : 0),
      nutrition: baseStreaks.nutrition + (pastCalories >= 1500 ? 1 : 0), // Assuming 1500 is a basic target
      habits: baseStreaks.habits + (pastHabitPercentage === 100 ? 1 : 0)
    };
  }, [baseStreaks, hydrationAmount, dailyGoal, habits, meals, sleepLogs]);

  useEffect(() => {
    if (!currentUser) return;
    const currentHour = new Date().getHours();
    const todayStr = getLocalDateString();
    let addedAny = false;
    const newNotifs = [...persistedNotifications];
    
    const addNotif = (notif: Omit<AppNotification, 'timestamp'>) => {
      if (!newNotifs.some(n => n.id === notif.id)) {
        newNotifs.push({ ...notif, timestamp: Date.now() });
        addedAny = true;
      }
    };
    
    const getPhrase = (phrases: string[]) => phrases[Math.floor(Math.random() * phrases.length)];
    
    const hasLunch = meals.some(m => m.type === 'Lunch');
    const hasDinner = meals.some(m => m.type === 'Dinner');

    if (currentHour >= 12 && currentHour <= 15 && !hasLunch) {
      addNotif({
        id: `meal_lunch_reminder_${todayStr}`,
        type: 'insight',
        title: getPhrase(["Fuel up!", "Midday energy!", "Lunchtime!"]),
        message: "You haven't logged lunch yet. Keeping track of your midday meal helps Aurora balance your daily macros.",
        icon: 'nutrition',
        color: '#4ade80'
      });
    }

    if (currentHour >= 18 && currentHour <= 22 && !hasDinner) {
      addNotif({
        id: `meal_dinner_reminder_${todayStr}`,
        type: 'insight',
        title: getPhrase(["Dinner is served?", "Evening fuel!", "What's on the menu?"]),
        message: "Don't forget to log your dinner! Accurate calorie tracking is essential for your long-term health goals.",
        icon: 'restaurant',
        color: '#4ade80'
      });
    }

    // Insights from Aurora AI
    healthMemories.forEach((memory, idx) => {
      addNotif({
        id: `insight_${idx}_${todayStr}`, // Assuming healthMemories might regenerate or persist daily
        type: 'insight',
        title: getPhrase(["Aurora has an idea.", "A new perspective.", "Health insight ready!"]),
        message: memory,
        icon: 'sparkles',
        color: '#a855f7'
      });
    });

    // Achievements Check
    let achievementsUpdated = false;
    const newAchievements = [...achievements];
    
    newAchievements.forEach((badge, idx) => {
      if (!badge.unlockedAt) {
        const streakVal = currentStreaks[badge.requirementType as keyof GlobalStreaks] || 0;
        if (streakVal >= badge.requirementValue) {
          achievementsUpdated = true;
          newAchievements[idx] = { ...badge, unlockedAt: Date.now() };
          
          addNotif({
            id: `badge_unlocked_${badge.id}`,
            type: 'insight',
            title: `Achievement Unlocked!`,
            message: `Congratulations! You've unlocked the "${badge.name}" badge for your ${badge.requirementValue}-day ${badge.requirementType} streak!`,
            icon: 'trophy',
            color: '#fbbf24' // Gold color for badges
          });
        }
      }
    });

    if (addedAny) {
      setPersistedNotifications(newNotifs);
      queueFirebaseUpdate({ persistedNotifications: newNotifs });
    }
    
    if (achievementsUpdated) {
      setAchievements(newAchievements);
      queueFirebaseUpdate({ achievements: newAchievements });
    }
  }, [hydrationAmount, sleepLogs, habits, meals, healthMemories, dailyGoal, currentUser, persistedNotifications, currentStreaks, achievements]);

'''

if start_idx != -1 and end_idx != -1:
    content = content[:start_idx] + replacement + content[end_idx:]
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("Replaced!")
else:
    print("Could not find markers")
