import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart, LineChart, PieChart } from 'react-native-gifted-charts';
import { useGlobalHealth , getLocalDateString} from '../context/GlobalContext';

const { width } = Dimensions.get('window');

export default function ReportsScreen() {
  const [activeTab, setActiveTab] = useState<'Weekly' | 'Monthly'>('Weekly');
  const [activeBarIndex, setActiveBarIndex] = useState<{ [chart: string]: number | null }>({});
  const { 
    hydrationAmount, dailyGoal, 
    sleepHours, sleepLogs, 
    habits, 
    meals,
    historicalStats
  } = useGlobalHealth();

  // ---------------- REAL DATA WITH HISTORY ---------------- //
  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  
  // Calculate exact dates for the current week (Monday-based)
  const today = new Date();
  const currentDayOfWeek = today.getDay() === 0 ? 7 : today.getDay(); // 1=Mon, 7=Sun
  const monday = new Date(today);
  monday.setDate(today.getDate() - currentDayOfWeek + 1);
  
  const weekDates = daysOfWeek.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return getLocalDateString(d);
  });
  
  const todayStr = getLocalDateString(today);

  const getDayValue = (dateStr: string, statKey: 'hydrationAmount' | 'nutritionCalories' | 'habitCompletion', liveValue: number) => {
    if (dateStr === todayStr) return liveValue;
    if (dateStr > todayStr) return 0; // Future
    const historyEntry = historicalStats?.find(s => s.date === dateStr);
    return (historyEntry && historyEntry[statKey] !== undefined) ? historyEntry[statKey] : 0;
  };

  // 1. Hydration
  const hydrationData = daysOfWeek.map((day, index) => {
    const dateStr = weekDates[index];
    const val = getDayValue(dateStr, 'hydrationAmount', hydrationAmount) as number;
    return { value: val, label: day, frontColor: val >= dailyGoal ? '#2563eb' : '#60a5fa' };
  });

  // 2. Sleep
  const sleepData = daysOfWeek.map((day, index) => {
    const dateStr = weekDates[index];
    const log = sleepLogs.find(l => l.date === dateStr);
    const hours = log ? Number(log.hours.toFixed(1)) : 0;
    return {
      value: hours,
      label: day,
      frontColor: hours >= 7 ? '#6366f1' : '#818cf8'
    };
  });

  // 3. Habits
  const activeHabitsCount = habits.filter(h => h.status !== 'paused').length || 1;
  const completedHabitsCount = habits.filter(h => h.status === 'completed').length;
  const todayHabitCompletion = Math.round((completedHabitsCount / activeHabitsCount) * 100);
  
  const habitData = daysOfWeek.map((day, index) => {
    const dateStr = weekDates[index];
    const val = getDayValue(dateStr, 'habitCompletion', todayHabitCompletion) as number;
    return { value: val, label: day, frontColor: '#c084fc' };
  });

  // 4. Nutrition (Macro Distribution Donut)
  const todayNutrition = meals.reduce((sum, m) => sum + m.calories, 0);
  const totalProteinCals = meals.reduce((sum, m) => sum + ((m.protein||0) * 4), 0);
  const totalCarbsCals = meals.reduce((sum, m) => sum + ((m.carbs||0) * 4), 0);
  const totalFatCals = meals.reduce((sum, m) => sum + ((m.fat||0) * 9), 0);
  
  const hasMeals = todayNutrition > 0;
  const nutritionPieData = hasMeals ? [
    { value: totalProteinCals, color: '#f43f5e', gradientCenterColor: '#fb7185' },
    { value: totalCarbsCals, color: '#eab308', gradientCenterColor: '#fde047' },
    { value: totalFatCals, color: '#3b82f6', gradientCenterColor: '#93c5fd' }
  ] : [
    { value: 1, color: 'rgba(255,255,255,0.05)' }
  ];

  // 5. Monthly Data Blend (Consistency Score)
  const last28DaysDates = Array.from({length: 28}).map((_, i) => {
     const d = new Date(today);
     d.setDate(today.getDate() - i);
     return getLocalDateString(d);
  });
  
  const totalConsistencyMonthly = last28DaysDates.reduce((sum, dateStr) => {
     return sum + ((getDayValue(dateStr, 'habitCompletion', todayHabitCompletion) as number) || 0);
  }, 0);
  const monthlyConsistency = Math.round(totalConsistencyMonthly / 28) || 0;

  let consistencyLabel = 'Needs Work';
  let consistencyColor = '#f43f5e';
  let consistencyMessage = "You've had a slower month, completing ";
  let consistencySuffix = " of your planned routines. Let's focus on consistency!";
  
  if (monthlyConsistency >= 80) {
    consistencyLabel = 'Excellent';
    consistencyColor = '#03DAC6';
    consistencyMessage = "You have been incredibly consistent this month, completing ";
    consistencySuffix = " of your planned routines.";
  } else if (monthlyConsistency >= 50) {
    consistencyLabel = 'Good';
    consistencyColor = '#eab308';
    consistencyMessage = "You are making steady progress this month, completing ";
    consistencySuffix = " of your planned routines. Keep building momentum!";
  }

  const pieData = [
    { value: monthlyConsistency, color: consistencyColor, gradientCenterColor: consistencyColor },
    { value: Math.max(0, 100 - monthlyConsistency), color: 'rgba(255,255,255,0.1)' }
  ];

  // Behavior Trends - 4 Weeks of Data
  const getWeeklyAverages = () => {
    const sleepAverages = [];
    const hydrationAverages = [];
    
    // w=3 is 21-27 days ago (Week 1), w=0 is 0-6 days ago (Week 4)
    for (let w = 3; w >= 0; w--) {
      let sleepSum = 0;
      let hydrationSum = 0;
      let sleepDays = 0;
      let hydrationDays = 0;
      
      for (let d = 0; d < 7; d++) {
        const offset = w * 7 + d;
        const dateStr = last28DaysDates[offset];
        
        // Sleep
        const sLog = sleepLogs.find(l => l.date === dateStr);
        if (sLog && sLog.hours > 0) {
           sleepSum += sLog.hours;
           sleepDays++;
        }
        
        // Hydration
        const hVal = getDayValue(dateStr, 'hydrationAmount', hydrationAmount) as number;
        if (hVal > 0) {
           hydrationSum += hVal;
           hydrationDays++;
        }
      }
      
      const avgSleep = sleepDays > 0 ? Number((sleepSum / sleepDays).toFixed(1)) : 0;
      const avgHydration = hydrationDays > 0 ? Number((hydrationSum / hydrationDays / 1000).toFixed(1)) : 0;
      
      const label = `W${4 - w}`; // W1, W2, W3, W4
      sleepAverages.push({ value: avgSleep, dataPointText: avgSleep > 0 ? `${avgSleep}h` : '', label });
      hydrationAverages.push({ value: avgHydration, dataPointText: avgHydration > 0 ? `${avgHydration}L` : '' });
    }

    // Force line rendering if array is completely empty
    if (sleepAverages.every(s => s.value === 0)) sleepAverages[0].value = 0.1;
    if (hydrationAverages.every(h => h.value === 0)) hydrationAverages[0].value = 0.1;

    return { sleepAverages, hydrationAverages };
  };

  const { sleepAverages: trendDataSleep, hydrationAverages: trendDataHydration } = getWeeklyAverages();

  // Dynamic Achievements
  const bestHabit = habits && habits.length > 0 ? habits.reduce((prev, current) => (prev.streak > current.streak) ? prev : current, habits[0]) : null;
  const highestStreak = bestHabit ? bestHabit.streak : 0;
  
  const recentSleepLogs = sleepLogs.slice(0, 28);
  const avgMonthlySleep = recentSleepLogs.length > 0 ? recentSleepLogs.reduce((sum, log) => sum + log.hours, 0) / recentSleepLogs.length : 0;
  
  // Dynamic Areas for Improvement
  let sleepImprovementTitle = "Inconsistent Sleep Schedule";
  let sleepImprovementText = "Try to maintain a consistent bedtime to improve your sleep quality.";
  let showSleepWarning = false;

  if (avgMonthlySleep > 0 && avgMonthlySleep < 7) {
     showSleepWarning = true;
     sleepImprovementTitle = "Sleep Deprivation";
     sleepImprovementText = `You are averaging only ${avgMonthlySleep.toFixed(1)} hours of sleep. Try going to bed 30 minutes earlier to reach the 7-hour minimum for optimal health.`;
  } else if (avgMonthlySleep === 0) {
     showSleepWarning = true;
     sleepImprovementTitle = "Missing Sleep Data";
     sleepImprovementText = "You haven't logged any sleep recently. Tracking your sleep is critical for understanding your overall recovery.";
  }

  let secondaryImprovementTitle = "Late Night Snacks";
  let secondaryImprovementText = "Shifting caloric intake earlier in the day can improve your sleep quality.";
  let secondaryImprovementIcon: "water" | "trending-down" | "star" = "water";
  let secondaryImprovementColor = "#3b82f6";
  let secondaryImprovementBg = "bg-blue-500/10 border-blue-500/20";
  let secondaryImprovementTextColor = "text-blue-400";

  const avgHydrationMonthly = (last28DaysDates.reduce((sum, d) => sum + ((getDayValue(d, 'hydrationAmount', hydrationAmount) as number) || 0), 0) / 28) || 0;

  if (avgHydrationMonthly > 0 && avgHydrationMonthly < 2000) {
     secondaryImprovementTitle = "Hydration Deficit";
     secondaryImprovementText = `You are averaging ${Math.round(avgHydrationMonthly)}ml of water per day. Try keeping a full water bottle nearby to hit your goal.`;
     secondaryImprovementIcon = "water";
     secondaryImprovementColor = "#3b82f6";
     secondaryImprovementBg = "bg-blue-500/10 border-blue-500/20";
     secondaryImprovementTextColor = "text-blue-400";
  } else if (monthlyConsistency < 60) {
     secondaryImprovementTitle = "Habit Inconsistency";
     secondaryImprovementText = `Your habit completion is at ${monthlyConsistency}%. Focus on checking off just one core habit every day to build momentum.`;
     secondaryImprovementIcon = "trending-down";
     secondaryImprovementColor = "#f87171";
     secondaryImprovementBg = "bg-red-500/10 border-red-500/20";
     secondaryImprovementTextColor = "text-red-400";
  } else {
     secondaryImprovementTitle = "You're Doing Great!";
     secondaryImprovementText = "Your health metrics look incredibly strong across the board. Keep up the phenomenal work!";
     secondaryImprovementIcon = "star";
     secondaryImprovementColor = "#eab308";
     secondaryImprovementBg = "bg-yellow-500/10 border-yellow-500/20";
     secondaryImprovementTextColor = "text-yellow-400";
  }

  return (
    <View className="flex-1 bg-background">
      <LinearGradient colors={['#1e1b4b', '#121212']} locations={[0, 0.4]} style={{ flex: 1 }}>
        
        {/* Premium Header */}
        <View className="pt-16 pb-2 px-6 flex-row items-center justify-between z-10">
          <View className="flex-row items-center">
            <TouchableOpacity onPress={() => router.back()} className="mr-5 w-11 h-11 rounded-full bg-white/10 items-center justify-center border border-white/20 shadow-sm shadow-black/50">
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View>
              <Text className="text-white text-3xl font-extrabold tracking-wider">Analytics</Text>
              <Text className="text-primary text-[10px] tracking-widest uppercase font-bold mt-1">Your Health Insights</Text>
            </View>
          </View>
          <View className="w-11 h-11 rounded-full bg-primary/20 items-center justify-center border border-primary/30 shadow-md shadow-primary/20">
             <Ionicons name="stats-chart" size={18} color="#03DAC6" />
          </View>
        </View>

        {/* Premium Tab Toggle */}
        <View className="flex-row mx-6 mt-8 bg-black/40 rounded-2xl p-1.5 mb-8 border border-white/10 shadow-lg shadow-black/40">
          <TouchableOpacity 
            className={`flex-1 py-3.5 rounded-xl items-center flex-row justify-center ${activeTab === 'Weekly' ? 'bg-primary border border-primary/50 shadow-md shadow-primary/30' : ''}`}
            onPress={() => setActiveTab('Weekly')}
          >
            <Ionicons name="calendar-outline" size={16} color={activeTab === 'Weekly' ? '#FFF' : '#888'} style={{ marginRight: 6 }} />
            <Text className={`font-bold tracking-widest uppercase text-[11px] ${activeTab === 'Weekly' ? 'text-white' : 'text-gray-400'}`}>Weekly</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            className={`flex-1 py-3.5 rounded-xl items-center flex-row justify-center ${activeTab === 'Monthly' ? 'bg-primary border border-primary/50 shadow-md shadow-primary/30' : ''}`}
            onPress={() => setActiveTab('Monthly')}
          >
            <Ionicons name="calendar-number-outline" size={16} color={activeTab === 'Monthly' ? '#FFF' : '#888'} style={{ marginRight: 6 }} />
            <Text className={`font-bold tracking-widest uppercase text-[11px] ${activeTab === 'Monthly' ? 'text-white' : 'text-gray-400'}`}>Monthly</Text>
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          
          {activeTab === 'Weekly' ? (
            <View key="weekly" className="pb-20">
              
              {/* Hydration Progress */}
              <View className="bg-surface p-5 rounded-3xl mb-6 border border-white/5 shadow-lg shadow-black/20">
                <View className="flex-row items-center mb-6">
                  <View className="w-10 h-10 rounded-full bg-blue-500/20 items-center justify-center mr-3 border border-blue-500/30">
                    <Ionicons name="water" size={20} color="#3b82f6" />
                  </View>
                  <View>
                    <Text className="text-white font-bold text-lg">Hydration Progress</Text>
                    <Text className="text-gray-400 text-xs tracking-wide">Goal: {dailyGoal} ml / day</Text>
                  </View>
                </View>
                <View className="items-center">
                  <BarChart
                    data={hydrationData.map((d, index) => ({
                      ...d,
                      topLabelComponent: activeBarIndex['hydration'] === index ? () => (
                        <View style={{ backgroundColor: 'white', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignItems: 'center', marginTop: -32, position: 'absolute', width: 64, marginLeft: -20, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
                          <Text style={{ color: 'black', fontWeight: 'bold', fontSize: 10 }}>{d.value}ml</Text>
                        </View>
                      ) : null
                    }))}
                    onPress={(item: any, index: number) => {
                      setActiveBarIndex(prev => ({ ...prev, hydration: prev.hydration === index ? null : index }));
                    }}
                    barWidth={22}
                    spacing={16}
                    roundedTop
                    roundedBottom
                    hideRules
                    xAxisThickness={0}
                    yAxisThickness={0}
                    yAxisTextStyle={{ color: '#666' }}
                    xAxisLabelTextStyle={{ color: '#888', fontSize: 11 }}
                    noOfSections={3}
                    maxValue={3500}
                    showGradient
                    gradientColor="#2563eb"
                    isAnimated
                  />
                </View>
              </View>

              {/* Sleep Progress */}
              <View className="bg-surface p-5 rounded-3xl mb-6 border border-white/5 shadow-lg shadow-black/20">
                <View className="flex-row items-center mb-6">
                  <View className="w-10 h-10 rounded-full bg-indigo-500/20 items-center justify-center mr-3 border border-indigo-500/30">
                    <Ionicons name="moon" size={20} color="#6366f1" />
                  </View>
                  <View>
                    <Text className="text-white font-bold text-lg">Sleep Progress</Text>
                    <Text className="text-gray-400 text-xs tracking-wide">Avg {sleepHours.toFixed(1)} hrs / night</Text>
                  </View>
                </View>
                <View className="items-center">
                  <BarChart
                    data={sleepData.map((d, index) => ({
                      ...d,
                      topLabelComponent: activeBarIndex['sleep'] === index ? () => (
                        <View style={{ backgroundColor: 'white', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignItems: 'center', marginTop: -32, position: 'absolute', width: 64, marginLeft: -20, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
                          <Text style={{ color: 'black', fontWeight: 'bold', fontSize: 10 }}>{d.value}h</Text>
                        </View>
                      ) : null
                    }))}
                    onPress={(item: any, index: number) => {
                      setActiveBarIndex(prev => ({ ...prev, sleep: prev.sleep === index ? null : index }));
                    }}
                    barWidth={22}
                    spacing={20}
                    roundedTop
                    roundedBottom
                    hideRules
                    xAxisThickness={0}
                    yAxisThickness={0}
                    yAxisTextStyle={{ color: '#666' }}
                    noOfSections={4}
                    maxValue={10}
                    xAxisLabelTextStyle={{ color: '#888', fontSize: 11 }}
                    isAnimated
                  />
                </View>
              </View>

              {/* Habit Progress */}
              <View className="bg-surface p-5 rounded-3xl mb-6 border border-white/5 shadow-lg shadow-black/20">
                <View className="flex-row items-center mb-6">
                  <View className="w-10 h-10 rounded-full bg-purple-500/20 items-center justify-center mr-3 border border-purple-500/30">
                    <Ionicons name="checkmark-circle" size={20} color="#a855f7" />
                  </View>
                  <View>
                    <Text className="text-white font-bold text-lg">Habit Consistency</Text>
                    <Text className="text-gray-400 text-xs tracking-wide">{todayHabitCompletion}% completion today</Text>
                  </View>
                </View>
                <View className="items-center">
                  <BarChart
                    data={habitData.map((d, index) => ({
                      ...d,
                      topLabelComponent: activeBarIndex['habit'] === index ? () => (
                        <View style={{ backgroundColor: 'white', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignItems: 'center', marginTop: -32, position: 'absolute', width: 64, marginLeft: -20, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
                          <Text style={{ color: 'black', fontWeight: 'bold', fontSize: 10 }}>{d.value}%</Text>
                        </View>
                      ) : null
                    }))}
                    onPress={(item: any, index: number) => {
                      setActiveBarIndex(prev => ({ ...prev, habit: prev.habit === index ? null : index }));
                    }}
                    barWidth={22}
                    spacing={16}
                    roundedTop
                    roundedBottom
                    hideRules
                    xAxisThickness={0}
                    yAxisThickness={0}
                    yAxisTextStyle={{ color: '#666' }}
                    xAxisLabelTextStyle={{ color: '#888', fontSize: 11 }}
                    noOfSections={4}
                    maxValue={100}
                    showGradient
                    gradientColor="#c084fc"
                    isAnimated
                  />
                </View>
              </View>

              {/* Nutrition Progress */}
              <View className="bg-surface p-5 rounded-3xl mb-6 border border-white/5 shadow-lg shadow-black/20">
                <View className="flex-row items-center mb-6 justify-between">
                  <View className="flex-row items-center">
                    <View className="w-10 h-10 rounded-full bg-orange-500/20 items-center justify-center mr-3 border border-orange-500/30">
                      <Ionicons name="restaurant" size={20} color="#f97316" />
                    </View>
                    <View>
                      <Text className="text-white font-bold text-lg">Daily Macros</Text>
                      <Text className="text-gray-400 text-xs tracking-wide">{todayNutrition} kcal total today</Text>
                    </View>
                  </View>
                </View>
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 items-center justify-center">
                    <PieChart
                      data={nutritionPieData}
                      donut
                      radius={70}
                      innerRadius={45}
                      innerCircleColor="#1A1A1A"
                      focusOnPress
                      toggleFocusOnPress
                      centerLabelComponent={() => (
                         <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>{todayNutrition}</Text>
                            <Text style={{ color: '#9ca3af', fontSize: 10 }}>kcal</Text>
                         </View>
                      )}
                    />
                  </View>
                  <View className="flex-1 justify-center pl-4">
                    <View className="flex-row items-center mb-3">
                      <View className="w-3 h-3 rounded-full bg-rose-500 mr-2 shadow-sm shadow-rose-500" />
                      <View>
                        <Text className="text-white text-xs font-bold">Protein</Text>
                        <Text className="text-gray-400 text-[10px]">{Math.round(totalProteinCals/4)}g</Text>
                      </View>
                    </View>
                    <View className="flex-row items-center mb-3">
                      <View className="w-3 h-3 rounded-full bg-yellow-500 mr-2 shadow-sm shadow-yellow-500" />
                      <View>
                        <Text className="text-white text-xs font-bold">Carbs</Text>
                        <Text className="text-gray-400 text-[10px]">{Math.round(totalCarbsCals/4)}g</Text>
                      </View>
                    </View>
                    <View className="flex-row items-center">
                      <View className="w-3 h-3 rounded-full bg-blue-500 mr-2 shadow-sm shadow-blue-500" />
                      <View>
                        <Text className="text-white text-xs font-bold">Fat</Text>
                        <Text className="text-gray-400 text-[10px]">{Math.round(totalFatCals/9)}g</Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>

            </View>
          ) : (
            <View key="monthly" className="pb-20">
              
              {/* Consistency Score */}
              <View className="bg-surface p-6 rounded-3xl mb-6 border border-white/5 shadow-lg shadow-black/20 items-center relative overflow-hidden">
                <View className="absolute -top-10 -right-10 w-32 h-32 bg-primary/10 rounded-full blur-3xl" />
                <Text className="text-white font-bold text-xl mb-6">Consistency Score</Text>
                <View className="relative items-center justify-center">
                  <PieChart
                    donut
                    innerRadius={70}
                    radius={90}
                    data={pieData}
                    focusOnPress
                    toggleFocusOnPress
                      centerLabelComponent={() => (
                        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 36, fontWeight: '900', color: 'white' }}>{monthlyConsistency}%</Text>
                          <Text style={{ color: consistencyColor, fontSize: 12, textTransform: 'uppercase', letterSpacing: 2, marginTop: 4, fontWeight: 'bold' }}>{consistencyLabel}</Text>
                        </View>
                      )}
                  />
                </View>
                <Text className="text-gray-300 text-center mt-6 leading-relaxed">
                  {consistencyMessage}<Text style={{ color: consistencyColor }} className="font-bold">{monthlyConsistency}%</Text>{consistencySuffix}
                </Text>
              </View>

              {/* Achievements */}
              <View className="bg-surface p-5 rounded-3xl mb-6 border border-white/5 shadow-lg shadow-black/20 relative overflow-hidden">
                <Text className="text-white font-bold text-xl mb-5">Monthly Achievements</Text>
                
                <View className="flex-row mb-4 bg-white/5 p-4 rounded-2xl border border-white/5 items-center">
                  <View className={`w-12 h-12 rounded-full ${highestStreak > 0 ? 'bg-yellow-500/20 border-yellow-500/30' : 'bg-gray-500/20 border-gray-500/30'} items-center justify-center mr-4 border`}>
                    <Ionicons name="flame" size={24} color={highestStreak > 0 ? "#eab308" : "#9ca3af"} />
                  </View>
                  <View className="flex-1 justify-center">
                    <Text className="text-white font-bold text-base tracking-wide">
                      {highestStreak > 0 ? `${highestStreak}-Day Habit Streak` : `Streak Starter`}
                    </Text>
                    <Text className="text-gray-400 text-xs mt-1 leading-relaxed">
                      {highestStreak > 0 ? `You kept your "${bestHabit?.name}" habit going for ${highestStreak} days in a row!` : `Complete a habit today to start your first streak.`}
                    </Text>
                  </View>
                </View>

                <View className="flex-row bg-white/5 p-4 rounded-2xl border border-white/5 items-center">
                  <View className={`w-12 h-12 rounded-full ${avgMonthlySleep >= 7 ? 'bg-blue-500/20 border-blue-500/30' : 'bg-indigo-500/20 border-indigo-500/30'} items-center justify-center mr-4 border`}>
                    <Ionicons name="bed" size={24} color={avgMonthlySleep >= 7 ? "#3b82f6" : "#6366f1"} />
                  </View>
                  <View className="flex-1 justify-center">
                    <Text className="text-white font-bold text-base tracking-wide">
                      {avgMonthlySleep >= 7 ? `Sleep Master` : `Sleep Journey`}
                    </Text>
                    <Text className="text-gray-400 text-xs mt-1 leading-relaxed">
                      {avgMonthlySleep > 0 ? `You are averaging ${avgMonthlySleep.toFixed(1)} hours of sleep this month.` : `Log your sleep to earn this badge.`}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Weekly Averages */}
              <View className="bg-surface p-5 rounded-3xl mb-6 border border-white/5 shadow-lg shadow-black/20">
                <Text className="text-white font-bold text-xl mb-6">4-Week Trends</Text>
                
                {/* Sleep Trend */}
                <View className="mb-6 bg-white/5 p-4 rounded-2xl border border-white/5">
                  <View className="flex-row items-center mb-4">
                    <View className="w-8 h-8 rounded-full bg-indigo-500/20 items-center justify-center mr-3 border border-indigo-500/30">
                      <Ionicons name="moon" size={16} color="#6366f1" />
                    </View>
                    <Text className="text-white font-bold text-sm">Average Sleep (Hours)</Text>
                  </View>
                  <View className="items-center">
                    <BarChart
                      data={trendDataSleep.map((d, index) => ({
                        ...d,
                        frontColor: '#6366f1',
                          topLabelComponent: activeBarIndex['trendSleep'] === index ? () => (
                            <View style={{ backgroundColor: 'white', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignItems: 'center', marginTop: -32, position: 'absolute', width: 64, marginLeft: -16, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
                              <Text style={{ color: 'black', fontWeight: 'bold', fontSize: 10 }}>{d.value}h</Text>
                            </View>
                          ) : null
                      }))}
                      onPress={(item: any, index: number) => {
                        setActiveBarIndex(prev => ({ ...prev, trendSleep: prev.trendSleep === index ? null : index }));
                      }}
                      barWidth={28}
                      spacing={32}
                      roundedTop
                      roundedBottom
                      hideRules
                      xAxisThickness={0}
                      yAxisThickness={0}
                      yAxisTextStyle={{ color: '#666', fontSize: 10 }}
                      xAxisLabelTextStyle={{ color: '#888', fontSize: 11, fontWeight: 'bold' }}
                      noOfSections={3}
                      maxValue={10}
                      height={120}
                      isAnimated
                    />
                  </View>
                </View>

                {/* Hydration Trend */}
                <View className="bg-white/5 p-4 rounded-2xl border border-white/5">
                  <View className="flex-row items-center mb-4">
                    <View className="w-8 h-8 rounded-full bg-blue-500/20 items-center justify-center mr-3 border border-blue-500/30">
                      <Ionicons name="water" size={16} color="#3b82f6" />
                    </View>
                    <Text className="text-white font-bold text-sm">Average Hydration (Liters)</Text>
                  </View>
                  <View className="items-center">
                    <BarChart
                      data={trendDataHydration.map((d, index) => ({
                        ...d,
                        frontColor: '#3b82f6',
                          topLabelComponent: activeBarIndex['trendHydration'] === index ? () => (
                            <View style={{ backgroundColor: 'white', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignItems: 'center', marginTop: -32, position: 'absolute', width: 64, marginLeft: -16, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
                              <Text style={{ color: 'black', fontWeight: 'bold', fontSize: 10 }}>{d.value}L</Text>
                            </View>
                          ) : null
                      }))}
                      onPress={(item: any, index: number) => {
                        setActiveBarIndex(prev => ({ ...prev, trendHydration: prev.trendHydration === index ? null : index }));
                      }}
                      barWidth={28}
                      spacing={32}
                      roundedTop
                      roundedBottom
                      hideRules
                      xAxisThickness={0}
                      yAxisThickness={0}
                      yAxisTextStyle={{ color: '#666', fontSize: 10 }}
                      xAxisLabelTextStyle={{ color: '#888', fontSize: 11, fontWeight: 'bold' }}
                      noOfSections={3}
                      maxValue={4}
                      height={120}
                      isAnimated
                    />
                  </View>
                </View>
              </View>

              {/* Areas for Improvement */}
              <View className="bg-surface p-5 rounded-3xl mb-10 border border-white/5 shadow-lg shadow-black/20">
                <Text className="text-white font-bold text-xl mb-5">Areas for Improvement</Text>
                
                {showSleepWarning && (
                  <View className="flex-row items-start mb-4 bg-red-500/10 p-5 rounded-2xl border border-red-500/20">
                    <Ionicons name="warning" size={24} color="#f87171" style={{ marginRight: 12 }} />
                    <View className="flex-1">
                      <Text className="text-red-400 font-bold text-base mb-2 tracking-wide">{sleepImprovementTitle}</Text>
                      <Text className="text-gray-300 text-sm leading-relaxed">{sleepImprovementText}</Text>
                    </View>
                  </View>
                )}

                <View className={`flex-row items-start ${secondaryImprovementBg} p-5 rounded-2xl border`}>
                  <Ionicons name={secondaryImprovementIcon as any} size={24} color={secondaryImprovementColor} style={{ marginRight: 12 }} />
                  <View className="flex-1">
                    <Text className={`${secondaryImprovementTextColor} font-bold text-base mb-2 tracking-wide`}>{secondaryImprovementTitle}</Text>
                    <Text className="text-gray-300 text-sm leading-relaxed">{secondaryImprovementText}</Text>
                  </View>
                </View>

              </View>

            </View>
          )}
          
        </ScrollView>
      </LinearGradient>
    </View>
  );
}
