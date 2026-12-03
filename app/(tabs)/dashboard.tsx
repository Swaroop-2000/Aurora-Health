import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Animated, Switch, Platform, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlobalHealth } from '../../context/GlobalContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PulseIcon = ({ color }: { color: string }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 4, duration: 800, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 800, useNativeDriver: true })
      ])
    ).start();
  }, []);

  return (
    <View className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white/5 items-center justify-center">
      <Animated.View style={{ transform: [{ translateX: anim }] }}>
        <Ionicons name="chevron-forward" size={16} color={color} />
      </Animated.View>
    </View>
  );
};

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { hydrationAmount, dailyGoal, sleepHours, habits, meals, measurementSystem, userProfile, unreadNotificationsCount, connectedDevices, fitbitSteps, demoMode, setDemoMode } = useGlobalHealth();
  const displaySteps = demoMode ? 7432 : fitbitSteps;
  
  const completedHabitsCount = habits.filter(h => h.status === 'completed').length;
  const activeHabitsCount = habits.filter(h => h.status !== 'paused').length || 1;
  const habitProgress = Math.round((completedHabitsCount / activeHabitsCount) * 100);

  const totalCalories = meals.reduce((sum, m) => sum + m.calories, 0);
  const totalProtein = meals.reduce((sum, m) => sum + m.protein, 0);
  const totalCarbs = meals.reduce((sum, m) => sum + m.carbs, 0);
  const totalFat = meals.reduce((sum, m) => sum + m.fat, 0);

  const isMetric = measurementSystem === 'Metric';
  const displayHydration = isMetric ? hydrationAmount : Math.round(hydrationAmount * 0.033814);
  const displayHydrationGoal = isMetric ? `${dailyGoal} ML` : `${Math.round(dailyGoal * 0.033814)} OZ`;

  const [dynamicInsight, setDynamicInsight] = useState("Aurora is watching your patterns...");
  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchInsight = async () => {
      const currentStatsHash = `${hydrationAmount}-${sleepHours}-${completedHabitsCount}-${meals.length}`;
      const savedHash = await AsyncStorage.getItem('lastInsightHash');
      const savedInsight = await AsyncStorage.getItem('lastInsightText');
      const savedDate = await AsyncStorage.getItem('lastInsightDate');
      const today = new Date().toLocaleDateString();
      
      if (savedDate === today && savedHash === currentStatsHash && savedInsight) {
        if (isMounted) setDynamicInsight(savedInsight);
        return;
      }

      if (hydrationAmount === 0 && sleepHours === 0 && activeHabitsCount === 0 && meals.length === 0) {
        if (isMounted) setDynamicInsight("Aurora is watching your patterns... Keep logging your data to unlock deeply personalized health insights! 👀");
        return;
      }

      if (isMounted) setIsGeneratingInsight(true);
      
      try {
        const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";
        const prompt = `You are Aurora, an AI health companion. 
User's current daily stats:
- Hydration: ${displayHydration} ${isMetric ? 'ml' : 'oz'} / ${displayHydrationGoal}
- Sleep: ${sleepHours} hours
- Habits completed: ${completedHabitsCount} / ${activeHabitsCount}
- Meals logged: ${meals.length} (Total cals: ${totalCalories}, Protein: ${totalProtein}g)

Based on these exact numbers, generate ONE catchy, highly creative, and informative insight (1-2 sentences). 
Make it sound like a premium health coach. Use exactly one or two emojis. Do not greet the user, just give the insight.`;

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Authorization": `Bearer ${GROQ_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "openai/gpt-oss-120b",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.7,
            max_tokens: 512,
            reasoning_effort: "low"
          })
        });

        if (!response.ok) throw new Error("Failed to fetch insight");
        const data = await response.json();
        const insight = (data?.choices?.[0]?.message?.content || "").trim().replace(/^"|"$/g, '');
        if (!insight) throw new Error("Empty insight");
        
        if (isMounted) {
          setDynamicInsight(insight);
          setIsGeneratingInsight(false);
        }
        await AsyncStorage.setItem('lastInsightHash', currentStatsHash);
        await AsyncStorage.setItem('lastInsightText', insight);
        await AsyncStorage.setItem('lastInsightDate', today);
      } catch (err) {
        if (isMounted) {
          setDynamicInsight("Every healthy choice adds up. Keep logging your data to unlock personalized insights!");
          setIsGeneratingInsight(false);
        }
      }
    };

    const timer = setTimeout(fetchInsight, 1500);
    return () => { isMounted = false; clearTimeout(timer); };
  }, [hydrationAmount, sleepHours, completedHabitsCount, meals.length, dailyGoal, activeHabitsCount, totalCalories, totalProtein, displayHydration, displayHydrationGoal, isMetric]);

  const currentHour = new Date().getHours();
  let greeting = 'Good evening';
  if (currentHour < 12) greeting = 'Good morning';
  else if (currentHour < 18) greeting = 'Good afternoon';

  const currentDate = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <View 
      className="flex-1 bg-background"
      style={{ paddingTop: Platform.OS === 'web' ? 48 : insets.top + 16 }}
    >
      <View className="px-6 mb-4 flex-row justify-between items-start z-10 w-full">
        <View className="flex-row items-start flex-1 mr-2 mt-1">
          {/* Premium Avatar */}
          <View className="w-14 h-14 bg-purple-500 rounded-full p-[2px] mr-4 shadow-[0_0_15px_rgba(168,85,247,0.4)]">
            <View className="w-full h-full bg-[#121212] rounded-full items-center justify-center border-2 border-background">
              <Text className="text-primary text-xl font-bold">{userProfile?.name ? userProfile.name.charAt(0).toUpperCase() : 'A'}</Text>
            </View>
          </View>
          
          <View className="flex-1">
            <Text className="text-gray-400 text-sm font-medium tracking-widest uppercase mb-0.5">{currentDate}</Text>
            <View className="flex-row items-center">
              <Text className="text-white text-2xl font-extrabold tracking-wide mr-2 flex-shrink-1" numberOfLines={1}>{userProfile?.name?.split(' ')[0] || 'User'}</Text>
              {userProfile?.isPro !== false && (
                <View className="bg-orange-500 px-2 py-0.5 rounded-md shadow-sm">
                  <Text className="text-[#121212] text-[9px] font-black tracking-widest uppercase">PRO</Text>
                </View>
              )}
            </View>
            <Text className="text-primary text-xs font-semibold tracking-wide mt-0.5 opacity-80">{greeting}</Text>
          </View>
        </View>

        <TouchableOpacity 
          onPress={() => router.push('/notifications')} 
          className="relative w-12 h-12 rounded-full bg-white/5 items-center justify-center border border-white/10 shadow-lg backdrop-blur-md active:bg-white/10"
        >
          <Ionicons name="notifications-outline" size={24} color="#FFF" />
          {unreadNotificationsCount > 0 && (
            <View className="absolute top-2.5 right-3 w-3 h-3 bg-red-500 rounded-full border-2 border-[#121212] shadow-sm shadow-red-500/50" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-6" contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
      {/* Daily Insight Card */}
      <View className="bg-surface p-5 rounded-2xl mb-6 shadow-sm border-l-4 border-orange-500">
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-orange-500 font-bold uppercase tracking-widest text-xs">Daily Insight</Text>
          {isGeneratingInsight && <ActivityIndicator size="small" color="#f97316" />}
        </View>
        <Text className="text-textPrimary text-base leading-relaxed">
          {dynamicInsight}
        </Text>
      </View>

      <View className="flex-row justify-between mb-6" style={{ gap: 16 }}>
        {/* Hydration Card */}
        <TouchableOpacity 
          className="flex-1 mr-2 rounded-2xl overflow-hidden shadow-lg border border-white/5 border-l-4 border-l-blue-500 bg-surface active:opacity-80"
          onPress={() => router.push('/hydration')}
        >
          <View className="p-4 flex-1 relative">
            <PulseIcon color="#3b82f6" />
            <View className="flex-row items-center mb-3 pr-8">
              <Ionicons name="water" size={18} color="#3b82f6" />
              <Text className="text-blue-400 font-bold ml-2 tracking-widest flex-shrink text-xs uppercase" numberOfLines={1}>Hydration</Text>
            </View>
            <Text className="text-white font-bold text-2xl mb-1">{`${displayHydration}${isMetric ? '' : ' oz'}`}</Text>
            <Text className="text-gray-400 text-xs mb-3">of {displayHydrationGoal} goal</Text>
            <View className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <View className="h-full bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.6)]" style={{ width: `${Math.min((hydrationAmount / dailyGoal) * 100, 100)}%` }} />
            </View>
          </View>
        </TouchableOpacity>

        {/* Sleep Card */}
        <TouchableOpacity 
          className="flex-1 ml-2 rounded-2xl overflow-hidden shadow-lg border border-white/5 border-l-4 border-l-indigo-500 bg-surface active:opacity-80"
          onPress={() => router.push('/sleep')}
        >
          <View className="p-4 flex-1 relative">
            <PulseIcon color="#6366f1" />
            <View className="flex-row items-center mb-3 pr-8">
              <Ionicons name="moon" size={18} color="#6366f1" />
              <Text className="text-indigo-400 font-bold ml-2 tracking-widest flex-shrink text-xs uppercase" numberOfLines={1}>Sleep</Text>
            </View>
            <Text className="text-white font-bold text-2xl mb-1">{`${Math.floor(sleepHours)}h ${Math.round((sleepHours % 1) * 60)}m`}</Text>
            <Text className="text-gray-400 text-xs mb-3">Avg this week</Text>
            <View className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <View className="h-full bg-indigo-500 rounded-full w-[85%] shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
            </View>
          </View>
        </TouchableOpacity>
      </View>

      {/* Habit Card */}
      <TouchableOpacity 
        className="rounded-2xl mb-6 border border-white/5 border-l-4 border-l-purple-500 bg-surface overflow-hidden shadow-lg active:opacity-80"
        onPress={() => router.push('/habits')}
      >
        <View className="p-5 relative">
          <PulseIcon color="#a855f7" />
          <View className="flex-row items-center mb-4">
            {/* Left: Score */}
            <View className="items-center justify-center mr-4 w-16 h-16 rounded-full border-[3px] border-purple-500/20 bg-purple-500/10 shadow-[0_0_15px_rgba(168,85,247,0.2)] px-1">
              <Text 
                  className="text-purple-400 font-bold text-lg text-center" 
                  adjustsFontSizeToFit 
                  numberOfLines={1}
                >{habitProgress}%</Text>
            </View>

            {/* Right: Info */}
            <View className="flex-1 pr-8">
              <Text className="text-white font-bold text-lg mb-1 tracking-wide">Consistency</Text>
              <Text className="text-gray-400 text-xs leading-relaxed">
                You've completed {completedHabitsCount} out of {activeHabitsCount} habits today.
              </Text>
            </View>
          </View>
          
          {/* Progress Bar */}
          <View className="w-full h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden">
            <View className="h-full bg-purple-500 rounded-full shadow-[0_0_8px_rgba(168,85,247,0.6)]" style={{ width: `${habitProgress}%` }} />
          </View>
        </View>
      </TouchableOpacity>

      {/* Fitbit Card */}
      {connectedDevices.fitbit && (
        <View className="rounded-2xl mb-10 border border-white/5 border-l-4 border-l-cyan-500 bg-surface shadow-lg overflow-hidden">
          <View className="p-5 relative overflow-hidden">
            <View className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 rounded-full blur-3xl" />
            <View className="flex-row justify-between items-center mb-4 w-full">
              <Text className="text-white font-bold text-lg tracking-wide mr-2 flex-1" numberOfLines={1}>Fitbit</Text>
              <View className="flex-row items-center flex-shrink-0">
                <Text className="text-gray-400 text-[10px] font-bold mr-1">Demo</Text>
                <Switch 
                  value={demoMode} 
                  onValueChange={setDemoMode} 
                  trackColor={{ false: '#333', true: '#06b6d4' }} 
                  thumbColor="#FFF" 
                  style={{ transform: [{ scaleX: 0.7 }, { scaleY: 0.7 }] }}
                />
                <View className="bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20 ml-1">
                  <Text className="text-cyan-400 text-[10px] font-bold">Connected</Text>
                </View>
              </View>
            </View>

            <View className="bg-white/5 rounded-2xl p-4 border border-white/5 backdrop-blur-sm">
              <View className="flex-row items-center mb-2">
                <Ionicons name="walk" size={24} color="#06b6d4" />
                <View className="ml-3">
                  <Text className="text-gray-400 text-[10px] uppercase font-bold tracking-widest mb-1">Daily Steps</Text>
                  <Text className="text-white font-bold text-3xl tracking-wider">{displaySteps.toLocaleString()}</Text>
                </View>
              </View>
              <View className="w-full h-2 bg-white/5 rounded-full mt-3 overflow-hidden">
                <View className="h-full bg-cyan-500 rounded-full" style={{ width: `${Math.min(100, (displaySteps / 10000) * 100)}%` }} />
              </View>
              <Text className="text-gray-400 text-xs mt-2 text-right">{Math.max(0, 10000 - displaySteps).toLocaleString()} steps remaining</Text>
            </View>
          </View>
        </View>
      )}

      {/* Nutrition Card */}
      <TouchableOpacity 
        className="rounded-2xl mb-10 border border-white/5 border-l-4 border-l-orange-500 bg-surface shadow-lg overflow-hidden active:opacity-80"
        onPress={() => router.push('/nutrition')}
      >
        <View className="p-5 relative overflow-hidden">
          <PulseIcon color="#f97316" />
          <View className="absolute top-0 right-0 w-32 h-32 bg-orange-500/5 rounded-full blur-3xl" />
          <View className="flex-row justify-between items-center mb-4 pr-10">
            <Text className="text-white font-bold text-lg tracking-wide">Nutrition</Text>
            <View className="bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/20">
              <Text className="text-orange-400 text-xs font-bold">{`${meals.length} Meals`}</Text>
            </View>
          </View>

          <View className="bg-white/5 rounded-2xl p-4 border border-white/5 backdrop-blur-sm">
            <View className="flex-row justify-between mb-2">
              <View>
                <Text className="text-gray-400 text-[10px] uppercase font-bold tracking-widest mb-1">Calories</Text>
                <Text className="text-white font-bold text-2xl">{totalCalories}</Text>
              </View>
            </View>
            
            <View className="w-full h-[1px] bg-white/5 my-3" />
            
            <View className="flex-row justify-between px-2">
              <View className="items-center"><Text className="text-white font-semibold text-sm">{isMetric ? `${totalProtein}g` : `${(totalProtein * 0.00220462).toFixed(2)}lbs`}</Text><Text className="text-gray-400 text-[10px] uppercase mt-1">Protein</Text></View>
              <View className="items-center"><Text className="text-white font-semibold text-sm">{isMetric ? `${totalCarbs}g` : `${(totalCarbs * 0.00220462).toFixed(2)}lbs`}</Text><Text className="text-gray-400 text-[10px] uppercase mt-1">Carbs</Text></View>
              <View className="items-center"><Text className="text-white font-semibold text-sm">{isMetric ? `${totalFat}g` : `${(totalFat * 0.00220462).toFixed(2)}lbs`}</Text><Text className="text-gray-400 text-[10px] uppercase mt-1">Fat</Text></View>
            </View>
          </View>
        </View>
      </TouchableOpacity>
      {/* View Full Report Button */}
      <TouchableOpacity 
        className="mb-10 bg-gradient-to-r from-primary/20 to-purple-500/20 border border-white/10 py-4 rounded-2xl flex-row items-center justify-center shadow-lg active:opacity-80 relative overflow-hidden"
        onPress={() => router.push('/reports')}
      >
        <View className="absolute inset-0 bg-white/5" />
        <Ionicons name="bar-chart" size={20} color="#03DAC6" style={{ marginRight: 8 }} />
        <Text className="text-white font-bold text-lg tracking-wide">View Full Report</Text>
      </TouchableOpacity>
      
      </ScrollView>
    </View>
  );
}
