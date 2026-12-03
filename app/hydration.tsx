import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, TextInput } from 'react-native';
import { router } from 'expo-router';
import VirtualWaterBottle from '../components/VirtualWaterBottle';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useGlobalHealth } from '../context/GlobalContext';

export default function HydrationScreen() {
  const { hydrationAmount, dailyGoal, hydrationLogs, addHydration, updateDailyGoal, measurementSystem } = useGlobalHealth();
  const [isCustomModalVisible, setIsCustomModalVisible] = useState(false);
  const [isRemoveModalVisible, setIsRemoveModalVisible] = useState(false);
  const [isGoalModalVisible, setIsGoalModalVisible] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [removeAmount, setRemoveAmount] = useState('');
  const [newGoalInput, setNewGoalInput] = useState('');
  
  // AI Insight State
  const [aiInsight, setAiInsight] = useState({
    title: "Analyzing Hydration... 🤖",
    subtitle: "Aurora is looking at your data...",
    icon: "sparkles"
  });

  const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";
  const LLAMA_URL = "https://api.groq.com/openai/v1/chat/completions";
  
  const isMetric = measurementSystem === 'Metric';
  const displayGoal = isMetric ? dailyGoal / 1000 : Math.round(dailyGoal * 0.033814);
  const displayCurrent = isMetric ? (hydrationAmount / 1000).toFixed(1) : Math.round(hydrationAmount * 0.033814);
  const displayRemaining = isMetric ? (Math.max(dailyGoal - hydrationAmount, 0) / 1000).toFixed(1) : Math.round(Math.max(dailyGoal - hydrationAmount, 0) * 0.033814);
  const unitLabel = isMetric ? 'L' : 'oz';

  const progress = Math.min(hydrationAmount / dailyGoal, 1);
  const remaining = Math.max(dailyGoal - hydrationAmount, 0);

  const handleAddHydration = (amount: number) => {
    addHydration(amount);
  };

  // Fetch AI Insight
  useEffect(() => {
    const fetchInsight = async () => {
      try {
        const currentHour = new Date().getHours();
        const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        const prompt = `You are Aurora, a premium AI health coach for a modern app.
The user's goal is ${dailyGoal} ml. They have drank ${hydrationAmount} ml today. The time is ${timeString}.

Generate a catchy, unique, and highly motivating insight.
CRITICAL RULES:
1. DO NOT repeat the exact ml numbers in your text (the user can already see them on the screen).
2. Keep the subtitle punchy, conversational, and UNDER 12 words.
3. Make it sound like a premium health app (like Oura or Apple Health). Focus on energy, pace, or feeling good.

Respond ONLY with a raw JSON object matching this exact schema, with no markdown formatting:
{
  "title": "Short catchy title (e.g., Mid-day Slump? ⚡)",
  "subtitle": "Punchy 1-sentence insight (e.g., A quick glass right now will keep your energy peaking!)",
  "icon": "A valid Ionicons name (e.g., water, flame, sunny, trophy, battery-charging, alert-circle)"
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
            title: result.title || "Stay Hydrated! 💧",
            subtitle: result.subtitle || "Keep drinking water to hit your daily goal.",
            icon: result.icon || "water"
          });
        }
      } catch (error) {
        console.log("Failed to fetch AI insight:", error);
      }
    };

    // Debounce the fetch slightly so rapid button taps don't spam the API
    const timeoutId = setTimeout(() => {
      fetchInsight();
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [hydrationAmount, dailyGoal]);

  return (
    <View className="flex-1 bg-background">
      <LinearGradient colors={['#1E1E1E', '#121212']} style={{ flex: 1 }}>
        {/* Header */}
        <View className="pt-16 pb-4 px-6 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="p-2 bg-black/30 rounded-full">
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text className="text-white text-xl font-bold tracking-wide">Hydration</Text>
          <View className="w-10" />
        </View>

        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          
          {/* AI Insights */}
          <View className="bg-primary/20 p-4 rounded-2xl mb-8 border border-primary/30 flex-row items-center mt-2">
            <Ionicons name={aiInsight.icon as any} size={24} color="#BB86FC" className="mr-3" />
            <View className="ml-3 flex-1">
              <Text className="text-white font-bold text-base">{aiInsight.title}</Text>
              <Text className="text-textSecondary text-sm mt-1">{aiInsight.subtitle}</Text>
            </View>
          </View>

          {/* Virtual Water Bottle */}
          <View className="items-center mb-8">
            <VirtualWaterBottle progress={progress} />
          </View>

          {/* Stats */}
          <View className="flex-row justify-between bg-surface/80 p-6 rounded-3xl mb-8 border border-white/5">
            <TouchableOpacity className="items-center" onPress={() => setIsGoalModalVisible(true)}>
              <View className="flex-row items-center mb-1">
                <Text className="text-textSecondary text-xs font-bold uppercase tracking-wider mr-1">Goal</Text>
                <Ionicons name="pencil" size={10} color="#9ca3af" />
              </View>
              <Text className="text-white text-2xl font-bold">{`${displayGoal}${unitLabel}`}</Text>
            </TouchableOpacity>
            <View className="w-[1px] bg-white/10" />
            <View className="items-center">
              <Text className="text-primary text-xs font-bold uppercase tracking-wider mb-1">Current</Text>
              <Text className="text-white text-2xl font-bold">{`${displayCurrent}${unitLabel}`}</Text>
            </View>
            <View className="w-[1px] bg-white/10" />
            <View className="items-center">
              <Text className="text-textSecondary text-xs font-bold uppercase tracking-wider mb-1">Left</Text>
              <Text className="text-white text-2xl font-bold">{`${displayRemaining}${unitLabel}`}</Text>
            </View>
          </View>

          {/* Quick Add Buttons */}
          <Text className="text-white text-lg font-bold mb-4">Quick Add</Text>
          <View className="flex-row justify-between mb-4">
            <TouchableOpacity onPress={() => handleAddHydration(250)} className="bg-surface items-center p-4 rounded-2xl flex-1 mr-2 border border-white/5 active:bg-primary/30">
              <Ionicons name="cafe-outline" size={28} color="#60a5fa" mb={2} />
              <Text className="text-white font-semibold mt-2">{isMetric ? '250 ml' : '8 oz'}</Text>
              <Text className="text-textMuted text-xs mt-1">Glass</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={() => handleAddHydration(500)} className="bg-surface items-center p-4 rounded-2xl flex-1 mx-1 border border-white/5 active:bg-primary/30">
              <Ionicons name="water-outline" size={28} color="#60a5fa" mb={2} />
              <Text className="text-white font-semibold mt-2">{isMetric ? '500 ml' : '16 oz'}</Text>
              <Text className="text-textMuted text-xs mt-1">Bottle</Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row justify-between mb-8">
            <TouchableOpacity onPress={() => setIsCustomModalVisible(true)} className="bg-surface items-center p-4 rounded-2xl flex-1 mr-2 border border-white/5 border-dashed active:bg-white/10">
              <Ionicons name="add-circle-outline" size={28} color="#03DAC6" mb={2} />
              <Text className="text-white font-semibold mt-2">Custom</Text>
              <Text className="text-textMuted text-xs mt-1">Add Water</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setIsRemoveModalVisible(true)} className="bg-surface items-center p-4 rounded-2xl flex-1 ml-2 border border-ef4444/30 border-dashed active:bg-white/10">
              <Ionicons name="remove-circle-outline" size={28} color="#ef4444" mb={2} />
              <Text className="text-white font-semibold mt-2">Remove</Text>
              <Text className="text-textMuted text-xs mt-1">Delete Entry</Text>
            </TouchableOpacity>
          </View>

          {/* History */}
          <Text className="text-white text-lg font-bold mb-4">Today's History</Text>
          <View className="bg-surface/50 rounded-2xl p-5 mb-10 border border-white/5">
            {hydrationLogs.length === 0 ? (
              <Text className="text-textMuted text-center py-4">No water logged today yet.</Text>
            ) : (
              hydrationLogs.map((log, index) => {
                const isRemoval = log.amount < 0;
                const absAmount = Math.abs(log.amount);
                const displayLogAmount = isMetric ? absAmount : Math.round(absAmount * 0.033814);
                
                // Format time "10:30 AM"
                const date = new Date(log.timestamp);
                let hours = date.getHours();
                const minutes = date.getMinutes().toString().padStart(2, '0');
                const ampm = hours >= 12 ? 'PM' : 'AM';
                hours = hours % 12;
                hours = hours ? hours : 12;
                const timeString = `${hours}:${minutes} ${ampm}`;

                return (
                  <View key={log.id}>
                    <View className="flex-row justify-between items-center mb-4">
                      <View className="flex-row items-center">
                        <View className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${isRemoval ? 'bg-[#ef4444]/20' : 'bg-primary/20'}`}>
                          <Ionicons name={isRemoval ? "trash" : "water"} size={18} color={isRemoval ? "#ef4444" : "#60a5fa"} />
                        </View>
                        <View>
                          <Text className={`font-bold ${isRemoval ? 'text-[#ef4444]' : 'text-white'}`}>
                            {isRemoval ? '-' : '+'}{displayLogAmount} {unitLabel} {isRemoval ? 'Removed' : 'Water'}
                          </Text>
                          <Text className="text-textMuted text-xs">{timeString}</Text>
                        </View>
                      </View>
                    </View>
                    {index < hydrationLogs.length - 1 && (
                      <View className="w-full h-[1px] bg-white/5 mb-4" />
                    )}
                  </View>
                );
              })
            )}
          </View>

        </ScrollView>
      </LinearGradient>

      {/* Premium Custom Amount Modal */}
      <Modal visible={isCustomModalVisible} transparent={true} animationType="fade" onRequestClose={() => setIsCustomModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsCustomModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' }}>Add Custom Amount</Text>
            <Text style={{ color: '#A0A0A0', fontSize: 14, marginBottom: 24, textAlign: 'center' }}>Enter the amount in {isMetric ? 'ml' : 'oz'}</Text>
            
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
              <Ionicons name="water" size={24} color="#3b82f6" style={{ marginRight: 12 }} />
              <TextInput
                style={{ flex: 1, color: 'white', fontSize: 20, fontWeight: 'bold' }}
                placeholder="e.g. 150"
                placeholderTextColor="#A0A0A0"
                keyboardType="numeric"
                value={customAmount}
                onChangeText={setCustomAmount}
                autoFocus={true}
              />
              <Text style={{ color: '#A0A0A0', fontSize: 16, fontWeight: 'bold' }}>{isMetric ? 'ml' : 'oz'}</Text>
            </View>

            <TouchableOpacity 
              style={{ backgroundColor: '#3b82f6', paddingVertical: 16, borderRadius: 16, alignItems: 'center', shadowColor: '#3b82f6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
              onPress={() => {
                const amount = parseInt(customAmount);
                if (!isNaN(amount) && amount > 0) {
                  const finalAmount = isMetric ? amount : Math.round(amount / 0.033814);
                  handleAddHydration(finalAmount);
                  setCustomAmount('');
                  setIsCustomModalVisible(false);
                }
              }}
            >
              <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>Add to Daily Goal</Text>
            </TouchableOpacity>

          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Premium Remove Amount Modal */}
      <Modal visible={isRemoveModalVisible} transparent={true} animationType="fade" onRequestClose={() => setIsRemoveModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsRemoveModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' }}>Remove Water Log</Text>
            <Text style={{ color: '#A0A0A0', fontSize: 14, marginBottom: 24, textAlign: 'center' }}>How much {isMetric ? 'ml' : 'oz'} would you like to delete?</Text>
            
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 24, borderWidth: 1, borderColor: '#ef444450' }}>
              <Ionicons name="trash-outline" size={24} color="#ef4444" style={{ marginRight: 12 }} />
              <TextInput
                style={{ flex: 1, color: '#ef4444', fontSize: 20, fontWeight: 'bold' }}
                placeholder="e.g. 150"
                placeholderTextColor="#A0A0A0"
                keyboardType="numeric"
                value={removeAmount}
                onChangeText={setRemoveAmount}
                autoFocus={true}
              />
              <Text style={{ color: '#ef4444', fontSize: 16, fontWeight: 'bold' }}>{isMetric ? 'ml' : 'oz'}</Text>
            </View>

            <TouchableOpacity 
              style={{ backgroundColor: '#ef4444', paddingVertical: 16, borderRadius: 16, alignItems: 'center', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
              onPress={() => {
                const amount = parseInt(removeAmount);
                if (!isNaN(amount) && amount > 0) {
                  const finalAmount = isMetric ? amount : Math.round(amount / 0.033814);
                  // Pass a negative amount to subtract
                  handleAddHydration(-finalAmount);
                  setRemoveAmount('');
                  setIsRemoveModalVisible(false);
                }
              }}
            >
              <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>Delete from Log</Text>
            </TouchableOpacity>

          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Premium Edit Goal Modal */}
      <Modal visible={isGoalModalVisible} transparent={true} animationType="fade" onRequestClose={() => setIsGoalModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsGoalModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' }}>Set Daily Goal</Text>
            <Text style={{ color: '#A0A0A0', fontSize: 14, marginBottom: 24, textAlign: 'center' }}>What's your new daily target in {isMetric ? 'ml' : 'oz'}?</Text>
            
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
              <Ionicons name="flag" size={24} color="#10b981" style={{ marginRight: 12 }} />
              <TextInput
                style={{ flex: 1, color: 'white', fontSize: 20, fontWeight: 'bold' }}
                placeholder={`Current: ${displayGoal}`}
                placeholderTextColor="#A0A0A0"
                keyboardType="numeric"
                value={newGoalInput}
                onChangeText={setNewGoalInput}
                autoFocus={true}
              />
              <Text style={{ color: '#A0A0A0', fontSize: 16, fontWeight: 'bold' }}>{isMetric ? 'ml' : 'oz'}</Text>
            </View>

            <TouchableOpacity 
              style={{ backgroundColor: '#10b981', paddingVertical: 16, borderRadius: 16, alignItems: 'center', shadowColor: '#10b981', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
              onPress={() => {
                const amount = parseInt(newGoalInput);
                if (!isNaN(amount) && amount > 0) {
                  const finalGoal = isMetric ? amount : Math.round(amount / 0.033814);
                  updateDailyGoal(finalGoal);
                  setNewGoalInput('');
                  setIsGoalModalVisible(false);
                }
              }}
            >
              <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>Save New Goal</Text>
            </TouchableOpacity>

          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

