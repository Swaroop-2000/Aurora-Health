import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, TextInput } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay, Easing } from 'react-native-reanimated';
import { useGlobalHealth , getLocalDateString} from '../context/GlobalContext';

// Animated Bar for Weekly Trends
const AnimatedBar = ({ value, maxValue, label, delay }: { value: number, maxValue: number, label: string, delay: number }) => {
  const heightAnim = useSharedValue(0);

  useEffect(() => {
    const targetHeight = Math.max((value / maxValue) * 100, 5); // min 5% height
    heightAnim.value = withDelay(delay, withTiming(targetHeight, { duration: 1000, easing: Easing.out(Easing.exp) }));
  }, [value]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      height: `${heightAnim.value}%`,
    };
  });

  const isOptimal = value >= 7 && value <= 9;

  return (
    <View className="items-center flex-1 h-32 justify-end mx-1">
      <Text className="text-white/60 text-xs mb-2 font-bold">{value}h</Text>
      <View className="w-full h-full bg-white/5 rounded-t-lg justify-end overflow-hidden">
        <Animated.View 
          className={`w-full rounded-t-lg ${isOptimal ? 'bg-primary' : 'bg-primary/40'}`} 
          style={animatedStyle} 
        />
      </View>
      <Text className="text-white/60 text-xs mt-2 uppercase font-bold">{label}</Text>
    </View>
  );
};

export default function SleepScreen() {
  const { sleepHours, sleepLogs, logSleep, userProfile, updateUserProfile } = useGlobalHealth();

  const [isLogSleepModalVisible, setIsLogSleepModalVisible] = useState(false);
  const [logHours, setLogHours] = useState(7);
  const [logMinutes, setLogMinutes] = useState(30);

  const [isEditScheduleModalVisible, setIsEditScheduleModalVisible] = useState(false);
  const [newBedTime, setNewBedTime] = useState(userProfile?.bedTime || '10:30 PM');
  const [newWakeTime, setNewWakeTime] = useState(userProfile?.wakeUpTime || '06:30 AM');

  // Fill weeklyData with the last 7 days of logs, or default if empty
  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  let weeklyData = [];
  
  if (sleepLogs.length === 0) {
    // Default fallback
    weeklyData = [
      { day: 'M', hours: 6.5 },
      { day: 'T', hours: 7.2 },
      { day: 'W', hours: 5.8 },
      { day: 'T', hours: 8.1 },
      { day: 'F', hours: 7.5 },
      { day: 'S', hours: 9.0 },
      { day: 'S', hours: 6.5 },
    ];
  } else {
    // Calculate the last 7 calendar days ending today
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = getLocalDateString(d);
      
      // Find the most recent log for this calendar day (sleepLogs is sorted newest first)
      const latestLogForDay = sleepLogs.find(log => log.date === dateStr);
      
      weeklyData.push({
        day: days[d.getDay()],
        hours: latestLogForDay ? latestLogForDay.hours : 0
      });
    }
  }

  const lastNightSleep = sleepLogs.length > 0 ? sleepLogs[0].hours : sleepHours;

  // Calculate consistency score based on last 28 days
  let optimalDays = 0;
  let totalLoggedDays = 0;
  
  const twentyEightDaysAgo = new Date();
  twentyEightDaysAgo.setDate(twentyEightDaysAgo.getDate() - 28);
  const cutoffDateStr = getLocalDateString(twentyEightDaysAgo);

  const recentLogsForConsistency = sleepLogs.filter(log => log.date >= cutoffDateStr);
  
  recentLogsForConsistency.forEach(log => {
    totalLoggedDays++;
    if (log.hours >= 7) {
      optimalDays++;
    }
  });

  const consistencyScore = totalLoggedDays > 0 ? Math.round((optimalDays / totalLoggedDays) * 100) : 0;

  const [aiInsight, setAiInsight] = useState({
    title: "Analyzing Sleep Data... 🤖",
    subtitle: "Aurora is reviewing your sleeping patterns...",
    icon: "sparkles",
    weeklyTrendText: "Analyzing weekly patterns..."
  });

  const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";
  const LLAMA_URL = "https://api.groq.com/openai/v1/chat/completions";

  // Fetch AI Insight
  useEffect(() => {
    const fetchInsight = async () => {
      try {
        const prompt = `You are Aurora, a premium AI health coach for a modern app.
User's Sleep Data:
- Last night's sleep: ${lastNightSleep} hours
- Weekly average: ${sleepHours} hours
- Consistency score: ${consistencyScore}% (optimal is 70%+)

Generate a catchy, unique, and highly motivating insight based on their sleep patterns.
CRITICAL RULES:
1. DO NOT repeat the exact hours or percentages in your text (the user can already see them on the screen).
2. Keep the subtitle punchy, conversational, and UNDER 15 words.
3. Make it sound like a premium health app (like Oura or Apple Health). Focus on recovery, energy, or restfulness.

Respond ONLY with a raw JSON object matching this exact schema, with no markdown formatting:
{
  "title": "Short catchy title (e.g., Prime Recovery 🌙)",
  "subtitle": "Punchy 1-sentence insight (e.g., Your consistent schedule is paying off with deeper, more restorative rest.)",
  "icon": "A valid Ionicons name (e.g., moon, bed, flash, battery-full, heart)",
  "weeklyTrendText": "A 1-sentence analytical observation about their weekly trend (e.g., Your sleep duration has been steadily increasing since Tuesday.)"
}`;

        const response = await fetch(LLAMA_URL, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${GROQ_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.7,
            response_format: { type: "json_object" }
          })
        });

        if (response.ok) {
          const data = await response.json();
          const generatedText = data.choices?.[0]?.message?.content || "{}";
          const result = JSON.parse(generatedText);
          
          setAiInsight({
            title: result.title || "Restful Nights 🌙",
            subtitle: result.subtitle || "Keep prioritizing your sleep for better daily energy.",
            icon: result.icon || "moon",
            weeklyTrendText: result.weeklyTrendText || "Your weekly sleeping patterns are looking consistent."
          });
        }
      } catch (error) {
        console.log("Failed to fetch AI insight:", error);
      }
    };

    fetchInsight();
  }, [lastNightSleep, sleepHours, consistencyScore]);

  return (
    <View className="flex-1 bg-background">
      {/* Night Sky Gradient */}
      <LinearGradient colors={['#0f172a', '#1e1b4b', '#121212']} style={{ flex: 1 }}>
        {/* Header */}
        <View className="pt-16 pb-4 px-6 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="p-2 bg-white/10 rounded-full">
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text className="text-white text-xl font-bold tracking-wide">Sleep</Text>
          <View className="w-10" />
        </View>

        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          
          {/* AI Insights */}
          <View className="bg-primary/20 p-4 rounded-2xl mb-8 border border-primary/30 flex-row mt-2 items-center">
            <Ionicons name={aiInsight.icon as any} size={24} color="#BB86FC" className="mr-3" />
            <View className="ml-3 flex-1">
              <Text className="text-white font-bold text-base">{aiInsight.title}</Text>
              <Text className="text-textSecondary text-sm mt-1 leading-relaxed">
                {aiInsight.subtitle}
              </Text>
            </View>
          </View>

          {/* Core Analysis Card */}
          <View className="items-center mb-8 bg-surface/40 p-8 rounded-[40px] border border-white/5 relative overflow-hidden shadow-2xl">
            <View className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl" />
            <View className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl" />
            
            <Text className="text-primary font-bold tracking-widest text-xs uppercase mb-2">Last Night's Sleep</Text>
            <View className="flex-row items-baseline justify-center">
              <Text className="text-white text-6xl font-light tracking-tighter">{Math.floor(lastNightSleep)}</Text>
              <Text className="text-textSecondary text-2xl font-light mx-1">h</Text>
              <Text className="text-white text-6xl font-light tracking-tighter">{Math.round((lastNightSleep % 1) * 60)}</Text>
              <Text className="text-textSecondary text-2xl font-light mx-1">m</Text>
            </View>
            
            <View className="flex-row items-center mt-6 bg-white/5 px-4 py-2 rounded-full border border-white/10">
              <View className={`w-2 h-2 rounded-full mr-2 ${consistencyScore >= 70 ? 'bg-green-400' : 'bg-primary/60'}`} />
              <Text className="text-white font-semibold">Consistency Score: {consistencyScore}%</Text>
            </View>
          </View>

          {/* Quick Actions */}
          <View className="flex-row justify-between mb-10" style={{ gap: 12 }}>
            <TouchableOpacity onPress={() => setIsLogSleepModalVisible(true)} className="bg-primary flex-1 p-4 rounded-2xl items-center flex-row justify-center shadow-lg">
              <Ionicons name="add" size={20} color="#121212" />
              <Text className="text-background font-bold ml-2">Log Sleep</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setIsEditScheduleModalVisible(true)} className="bg-surface flex-1 p-4 rounded-2xl items-center flex-row justify-center border border-white/10">
              <Ionicons name="options-outline" size={20} color="#FFF" />
              <Text className="text-white font-bold ml-2">Edit Schedule</Text>
            </TouchableOpacity>
          </View>

          {/* Weekly Trends */}
          <View className="mb-10">
            <View className="flex-row justify-between items-end mb-6">
              <Text className="text-white text-lg font-bold">Weekly Trends</Text>
              <Text className="text-primary font-bold text-sm">Avg: {Math.floor(sleepHours)}h {Math.round((sleepHours % 1) * 60)}m</Text>
            </View>
            
            <View className="bg-surface/50 rounded-3xl p-6 border border-white/5 flex-row justify-between items-end h-48">
              {weeklyData.map((data, index) => (
                <AnimatedBar 
                  key={index} 
                  value={data.hours} 
                  maxValue={10} 
                  label={data.day} 
                  delay={index * 100} 
                />
              ))}
            </View>
            <Text className="text-textSecondary text-xs mt-3 text-center">{aiInsight.weeklyTrendText}</Text>
          </View>

          {/* Monthly Trends */}
          <View className="mb-10">
            <View className="flex-row justify-between items-end mb-4">
              <Text className="text-white text-lg font-bold">Monthly Consistency</Text>
              <Text className="text-primary font-bold text-sm">Last 28 Days</Text>
            </View>
            
            <View className="bg-surface/50 rounded-3xl p-6 border border-white/5 items-center">
              <View className="flex-row flex-wrap w-full" style={{ gap: 8 }}>
                {Array.from({ length: 28 }).map((_, index) => {
                  // Last 28 calendar days
                  const d = new Date();
                  d.setDate(d.getDate() - (27 - index)); // Oldest to newest
                  const dateStr = getLocalDateString(d);
                  
                  const logForDay = sleepLogs.find(log => log.date === dateStr);
                  const hrs = logForDay ? logForDay.hours : 0;
                  
                  let bgClass = 'bg-white/10'; // poor or no data
                  if (hrs >= 7 && hrs <= 9) bgClass = 'bg-green-400'; // optimal
                  else if (hrs > 0) bgClass = 'bg-primary/60'; // average
                  
                  return (
                    <View 
                      key={index} 
                      className={`w-[11%] aspect-square rounded-lg ${bgClass}`} 
                    />
                  );
                })}
              </View>
              <View className="flex-row mt-6 justify-between w-full px-2">
                <View className="flex-row items-center">
                  <View className="w-3 h-3 rounded-sm bg-green-400 mr-2" />
                  <Text className="text-textSecondary text-xs">Optimal</Text>
                </View>
                <View className="flex-row items-center">
                  <View className="w-3 h-3 rounded-sm bg-primary/60 mr-2" />
                  <Text className="text-textSecondary text-xs">Average</Text>
                </View>
                <View className="flex-row items-center">
                  <View className="w-3 h-3 rounded-sm bg-white/10 mr-2" />
                  <Text className="text-textSecondary text-xs">Poor / None</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Recent History */}
          <Text className="text-white text-lg font-bold mb-4">Sleep History</Text>
          <View className="bg-surface/50 rounded-2xl p-5 mb-10 border border-white/5">
            {sleepLogs.length === 0 ? (
              <Text className="text-textSecondary text-center py-4">No sleep logs yet.</Text>
            ) : (
              sleepLogs.slice(0, 10).map((log, index) => {
                const logDate = new Date(log.date);
                const displayDate = logDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
                
                return (
                  <View key={log.id}>
                    <View className="flex-row justify-between items-center py-2">
                      <View className="flex-row items-center">
                        <View className="w-12 h-12 rounded-xl bg-primary/20 items-center justify-center mr-4">
                          <Ionicons name="moon" size={20} color="#03DAC6" />
                        </View>
                        <View>
                          <Text className="text-white font-bold text-base">{displayDate}</Text>
                          <Text className="text-textMuted text-xs mt-1">Target: {log.targetBedTime || '10:30 PM'} - {log.targetWakeTime || '06:30 AM'}</Text>
                        </View>
                      </View>
                      <Text className="text-white font-bold">{Math.floor(log.hours)}h {Math.round((log.hours % 1) * 60)}m</Text>
                    </View>
                    {index < Math.min(sleepLogs.length, 3) - 1 && (
                      <View className="w-full h-[1px] bg-white/5 my-2" />
                    )}
                  </View>
                );
              })
            )}
          </View>

        </ScrollView>
      </LinearGradient>

      {/* Log Sleep Modal */}
      <Modal visible={isLogSleepModalVisible} transparent={true} animationType="fade" onRequestClose={() => setIsLogSleepModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsLogSleepModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' }}>Log Sleep</Text>
            <Text style={{ color: '#A0A0A0', fontSize: 14, marginBottom: 24, textAlign: 'center' }}>Dial in the exact amount of rest you got.</Text>
            
            {/* Hours Selector */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#2A2A2A', borderRadius: 24, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#03DAC6', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Hours</Text>
                <Text style={{ color: '#A0A0A0', fontSize: 12 }}>Total sleep hours</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity onPress={() => setLogHours(h => Math.max(0, h - 1))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="remove" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={{ color: 'white', fontSize: 32, fontWeight: '300', width: 60, textAlign: 'center' }}>{logHours}</Text>
                <TouchableOpacity onPress={() => setLogHours(h => Math.min(24, h + 1))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="add" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Minutes Selector */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#2A2A2A', borderRadius: 24, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#03DAC6', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Minutes</Text>
                <Text style={{ color: '#A0A0A0', fontSize: 12 }}>Exact minutes</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity onPress={() => setLogMinutes(m => m === 0 ? 59 : m - 1)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="remove" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={{ color: 'white', fontSize: 32, fontWeight: '300', width: 60, textAlign: 'center' }}>{logMinutes}</Text>
                <TouchableOpacity onPress={() => setLogMinutes(m => m === 59 ? 0 : m + 1)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="add" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity 
              style={{ backgroundColor: '#03DAC6', paddingVertical: 16, borderRadius: 16, alignItems: 'center', shadowColor: '#03DAC6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
              onPress={() => {
                const totalHrs = logHours + (logMinutes / 60);
                if (totalHrs > 0) {
                  logSleep(totalHrs);
                  setIsLogSleepModalVisible(false);
                }
              }}
            >
              <Text style={{ color: '#121212', fontSize: 18, fontWeight: 'bold' }}>Save Log</Text>
            </TouchableOpacity>

          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Edit Schedule Modal */}
      <Modal visible={isEditScheduleModalVisible} transparent={true} animationType="fade" onRequestClose={() => setIsEditScheduleModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsEditScheduleModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' }}>Edit Schedule</Text>
            <Text style={{ color: '#A0A0A0', fontSize: 14, marginBottom: 24, textAlign: 'center' }}>Set your target bedtime and wake-up time.</Text>
            
            <Text style={{ color: '#A0A0A0', fontSize: 12, fontWeight: 'bold', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Target Bedtime</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
              <Ionicons name="moon-outline" size={24} color="#6366f1" style={{ marginRight: 12 }} />
              <TextInput
                style={{ flex: 1, color: 'white', fontSize: 18, fontWeight: 'bold' }}
                placeholder="10:30 PM"
                placeholderTextColor="#A0A0A0"
                value={newBedTime}
                onChangeText={setNewBedTime}
              />
            </View>

            <Text style={{ color: '#A0A0A0', fontSize: 12, fontWeight: 'bold', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Target Wake-up Time</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
              <Ionicons name="sunny-outline" size={24} color="#f59e0b" style={{ marginRight: 12 }} />
              <TextInput
                style={{ flex: 1, color: 'white', fontSize: 18, fontWeight: 'bold' }}
                placeholder="06:30 AM"
                placeholderTextColor="#A0A0A0"
                value={newWakeTime}
                onChangeText={setNewWakeTime}
              />
            </View>

            <TouchableOpacity 
              style={{ backgroundColor: '#03DAC6', paddingVertical: 16, borderRadius: 16, alignItems: 'center', shadowColor: '#03DAC6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
              onPress={() => {
                if (userProfile) {
                  updateUserProfile({ ...userProfile, bedTime: newBedTime, wakeUpTime: newWakeTime });
                }
                setIsEditScheduleModalVisible(false);
              }}
            >
              <Text style={{ color: '#121212', fontSize: 18, fontWeight: 'bold' }}>Update Schedule</Text>
            </TouchableOpacity>

          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

