import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, TextInput } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useGlobalHealth, Habit, HabitStatus } from '../context/GlobalContext';

export default function HabitScreen() {
  const { habits, setHabits, createHabit, updateHabitStatus, deleteHabit, moveHabit } = useGlobalHealth();
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitTime, setNewHabitTime] = useState<'Morning'|'Afternoon'|'Evening'>('Morning');

  const addNewHabit = (suggestion: { name: string, icon: string, timeOfDay: string }) => {
    createHabit(suggestion.name, suggestion.timeOfDay as any);
  };

  const completedCount = habits.filter(h => h.status === 'completed').length;
  const activeHabits = habits.filter(h => h.status !== 'paused');
  const progress = Math.round((completedCount / (activeHabits.length || 1)) * 100);

  // AI Insight State
  const [aiInsight, setAiInsight] = useState({
    title: "Analyzing Habits... 🤖",
    subtitle: "Aurora is looking at your daily routines...",
    icon: "sparkles"
  });

  const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";
  const LLAMA_URL = "https://api.groq.com/openai/v1/chat/completions";

  useEffect(() => {
    const fetchInsight = async () => {
      try {
        const activeCount = habits.filter(h => h.status !== 'paused').length;
        const completeCount = habits.filter(h => h.status === 'completed').length;
        const habitDetails = habits.map(h => `${h.name} (${h.status}, ${h.streak} day streak)`).join(', ');
        
        const prompt = `You are Aurora, a premium AI health coach for a modern app.
User's Habits Data:
- Completed today: ${completeCount} out of ${activeCount} active habits.
- Details: ${habitDetails}

Generate a catchy, unique, and highly motivating insight based on their habit progress today.
CRITICAL RULES:
1. DO NOT simply repeat the numbers (the user can already see 2/4 completed). Focus on streaks, momentum, or the specific habits they did/didn't do.
2. Keep the subtitle punchy, conversational, and UNDER 15 words.
3. Make it sound like a premium health app (like Oura or Apple Health). Focus on consistency, growth, or gentle nudges.

Respond ONLY with a raw JSON object matching this exact schema, with no markdown formatting:
{
  "title": "Short catchy title (e.g., Unstoppable Momentum 🔥)",
  "subtitle": "Punchy 1-sentence insight (e.g., Your morning routine is locked in. Let's conquer the afternoon!)",
  "icon": "A valid Ionicons name (e.g., flame, bulb, star, rocket, leaf)"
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
            title: result.title || "Building Momentum 🔥",
            subtitle: result.subtitle || "Keep checking off those habits to build your daily streak.",
            icon: result.icon || "bulb"
          });
        }
      } catch (error) {
        console.log("Failed to fetch AI insight:", error);
      }
    };

    const timeoutId = setTimeout(() => {
      fetchInsight();
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [habits]);

  return (
    <View className="flex-1 bg-background">
      <LinearGradient colors={['#3f2b96', '#a8c0ff', '#121212']} locations={[0, 0.4, 0.6]} style={{ flex: 1 }}>
        <View className="absolute w-full h-full bg-background/90" />
        
        {/* Header */}
        <View className="pt-16 pb-4 px-6 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="p-2 bg-white/10 rounded-full">
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text className="text-white text-xl font-bold tracking-wide">Habits</Text>
          <TouchableOpacity onPress={() => setIsAddModalVisible(true)} className="p-2 bg-primary rounded-full">
            <Ionicons name="add" size={24} color="#121212" />
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          
          {/* AI Insights */}
          <View className="bg-surface/80 p-4 rounded-2xl mb-8 border border-white/5 flex-row items-center mt-2">
            <Ionicons name={aiInsight.icon as any} size={24} color="#03DAC6" className="mr-3" />
            <View className="ml-3 flex-1">
              <Text className="text-white font-bold text-base">{aiInsight.title}</Text>
              <Text className="text-textSecondary text-sm mt-1 leading-relaxed">
                {aiInsight.subtitle}
              </Text>
            </View>
          </View>

          {/* Progress Overview */}
          <View className="bg-surface p-6 rounded-3xl mb-8 border border-white/5 flex-row justify-between items-center shadow-2xl">
            <View>
              <Text className="text-textSecondary text-xs uppercase font-bold tracking-widest mb-1">Daily Progress</Text>
              <Text className="text-white text-4xl font-light">{completedCount} <Text className="text-2xl text-textSecondary">/ {activeHabits.length}</Text></Text>
            </View>
            <View className="w-20 h-20 rounded-full border-4 border-white/10 items-center justify-center px-1">
              {/* Fake progress ring using border */}
              <View className="absolute w-full h-full rounded-full border-4 border-primary" style={{ borderLeftColor: 'transparent', borderBottomColor: 'transparent', transform: [{ rotate: '45deg' }] }} />
              <Text className="text-white text-2xl font-bold text-center" adjustsFontSizeToFit numberOfLines={1}>{`${progress}%`}</Text>
            </View>
          </View>

          <Text className="text-white text-lg font-bold mb-4">Today's Habits</Text>
          
          <View className="mb-10">
            {habits.map((habit, index) => (
              <View key={habit.id} className={`bg-surface p-4 rounded-2xl mb-3 flex-col border ${habit.status === 'completed' ? 'border-green-500/50' : 'border-white/5'}`}>
                
                {/* Main Row: Toggle, Info, Reorder */}
                <View className="flex-row items-center">
                  {/* Status Toggle */}
                  <TouchableOpacity 
                    onPress={() => updateHabitStatus(habit.id, habit.status === 'completed' ? 'pending' : 'completed')}
                    className={`w-12 h-12 rounded-xl items-center justify-center mr-4 ${habit.status === 'completed' ? 'bg-green-500' : habit.status === 'skipped' ? 'bg-red-500/20' : 'bg-white/5'}`}
                  >
                    <Ionicons 
                      name={habit.status === 'completed' ? 'checkmark' : habit.status === 'skipped' ? 'close' : habit.status === 'paused' ? 'pause' : habit.icon} 
                      size={24} 
                      color={habit.status === 'completed' ? '#121212' : habit.status === 'skipped' ? '#ef4444' : '#FFF'} 
                    />
                  </TouchableOpacity>

                  {/* Info */}
                  <View className="flex-1 pr-2">
                    <Text numberOfLines={1} className={`font-bold text-base ${habit.status === 'completed' ? 'text-white line-through opacity-70' : 'text-white'}`}>{habit.name}</Text>
                    <View className="flex-row items-center mt-1">
                      <Ionicons name="flame" size={12} color="#03DAC6" />
                      <Text className="text-textSecondary text-xs ml-1 mr-3">{habit.streak} day streak</Text>
                      <Text className="text-textMuted text-xs">{habit.timeOfDay}</Text>
                    </View>
                  </View>

                  {/* Reorder Controls */}
                  <View className="items-center justify-center bg-white/5 rounded-full py-1 border border-white/5">
                    <TouchableOpacity onPress={() => moveHabit(index, 'up')} className="px-1 py-1 opacity-50 active:opacity-100">
                      <Ionicons name="chevron-up" size={16} color="#FFF" />
                    </TouchableOpacity>
                    <View className="w-3 h-[1px] bg-white/10 my-1" />
                    <TouchableOpacity onPress={() => moveHabit(index, 'down')} className="px-1 py-1 opacity-50 active:opacity-100">
                      <Ionicons name="chevron-down" size={16} color="#FFF" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Actions Row */}
                <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-white/5 ml-16">
                  <View className="flex-row items-center">
                    {habit.status !== 'completed' && habit.status !== 'skipped' && (
                      <TouchableOpacity onPress={() => updateHabitStatus(habit.id, 'skipped')} className="px-3 py-1 mr-2 rounded-full bg-white/5 active:bg-white/10">
                        <Text className="text-textMuted text-[10px] font-bold uppercase tracking-wider">Skip</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={() => updateHabitStatus(habit.id, habit.status === 'paused' ? 'pending' : 'paused')} className="p-2 mr-2 rounded-full bg-white/5 border border-white/5 active:bg-white/10">
                      <Ionicons name={habit.status === 'paused' ? 'play' : 'pause'} size={14} color="#aaa" />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity onPress={() => deleteHabit(habit.id)} className="p-2 rounded-full bg-red-500/10 border border-red-500/20 active:bg-red-500/30">
                    <Ionicons name="trash" size={14} color="#ef4444" />
                  </TouchableOpacity>
                </View>
                
              </View>
            ))}
          </View>

          {/* Quick Create Suggestions */}
          <Text className="text-white text-lg font-bold mb-4">Build a New Habit</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-10">
            {[
              { name: 'Journaling', icon: 'journal', timeOfDay: 'Evening' },
              { name: 'Walking', icon: 'walk', timeOfDay: 'Afternoon' },
              { name: 'Early Bedtime', icon: 'moon', timeOfDay: 'Evening' },
              { name: 'Reading', icon: 'book', timeOfDay: 'Evening' },
            ].map((sugg, i) => (
              <TouchableOpacity 
                key={i} 
                onPress={() => addNewHabit(sugg)}
                className="bg-surface/50 p-4 rounded-2xl mr-3 border border-white/5 w-32 items-center active:bg-primary/20"
              >
                <Ionicons name="add-circle" size={32} color="#03DAC6" className="mb-2" />
                <Text className="text-white font-semibold text-center mt-2">{sugg.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

        </ScrollView>
      </LinearGradient>

      {/* Premium Create Habit Modal */}
      <Modal visible={isAddModalVisible} transparent={true} animationType="fade" onRequestClose={() => setIsAddModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsAddModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' }}>Create Custom Habit</Text>
            <Text style={{ color: '#A0A0A0', fontSize: 14, marginBottom: 24, textAlign: 'center' }}>Build a new routine to track every day.</Text>
            
            {/* Habit Name Input */}
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
              <Ionicons name="star" size={24} color="#03DAC6" style={{ marginRight: 12 }} />
              <TextInput
                style={{ flex: 1, color: 'white', fontSize: 18, fontWeight: 'bold' }}
                placeholder="e.g. Read 10 Pages"
                placeholderTextColor="#A0A0A0"
                value={newHabitName}
                onChangeText={setNewHabitName}
                autoFocus={true}
              />
            </View>

            {/* Time of Day Selection */}
            <Text style={{ color: '#A0A0A0', fontSize: 14, fontWeight: 'bold', marginBottom: 12, marginLeft: 4 }}>Time of Day</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 28 }}>
              {['Morning', 'Afternoon', 'Evening'].map((time) => (
                <TouchableOpacity
                  key={time}
                  onPress={() => setNewHabitTime(time as any)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 12,
                    marginHorizontal: 4,
                    borderRadius: 12,
                    backgroundColor: newHabitTime === time ? '#03DAC6' : '#2A2A2A',
                    borderWidth: 1,
                    borderColor: newHabitTime === time ? '#03DAC6' : 'rgba(255,255,255,0.05)'
                  }}
                >
                  <Text style={{ 
                    color: newHabitTime === time ? '#121212' : '#FFF', 
                    fontWeight: 'bold', 
                    fontSize: 14 
                  }}>{time}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Submit Button */}
            <TouchableOpacity 
              style={{ backgroundColor: '#03DAC6', paddingVertical: 16, borderRadius: 16, alignItems: 'center', shadowColor: '#03DAC6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
              onPress={() => {
                if (newHabitName.trim().length > 0) {
                  createHabit(newHabitName.trim(), newHabitTime);
                  setNewHabitName('');
                  setNewHabitTime('Morning');
                  setIsAddModalVisible(false);
                }
              }}
            >
              <Text style={{ color: '#121212', fontSize: 18, fontWeight: 'bold' }}>Create Habit</Text>
            </TouchableOpacity>

          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

