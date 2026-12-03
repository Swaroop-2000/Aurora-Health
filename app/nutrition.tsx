import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, TextInput } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useGlobalHealth, Meal } from '../context/GlobalContext';

export default function NutritionScreen() {
  const { meals, addMeal, updateMeal, deleteMeal, measurementSystem } = useGlobalHealth();
  const isMetric = measurementSystem === 'Metric';

  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null);
  const [isActionMenuVisible, setActionMenuVisible] = useState(false);
  const [isEditModalVisible, setEditModalVisible] = useState(false);
  
  // Add Meal specific state
  const [isAddModalVisible, setAddModalVisible] = useState(false);
  const [newMealType, setNewMealType] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks'>('Snacks');
  const [newMealName, setNewMealName] = useState('');
  const [newMealCalories, setNewMealCalories] = useState('');

  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editType, setEditType] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks'>('Snacks');

  const handleDelete = () => {
    if (selectedMeal) {
      deleteMeal(selectedMeal.id);
      setActionMenuVisible(false);
      setSelectedMeal(null);
    }
  };

  const openEditModal = () => {
    if (selectedMeal) {
      setEditCalories(selectedMeal.calories.toString());
      setEditProtein(selectedMeal.protein.toString());
      setEditCarbs(selectedMeal.carbs.toString());
      setEditFat(selectedMeal.fat.toString());
      setEditType(selectedMeal.type);
      setActionMenuVisible(false);
      setEditModalVisible(true);
    }
  };

  const saveEdits = () => {
    if (selectedMeal) {
      const typeIcon = editType === 'Breakfast' ? 'sunny-outline' : editType === 'Lunch' ? 'partly-sunny-outline' : editType === 'Dinner' ? 'moon-outline' : 'cafe-outline';
      updateMeal(selectedMeal.id, {
        calories: parseInt(editCalories) || 0,
        protein: parseInt(editProtein) || 0,
        carbs: parseInt(editCarbs) || 0,
        fat: parseInt(editFat) || 0,
        type: editType,
        icon: typeIcon as any
      });
      setEditModalVisible(false);
      setSelectedMeal(null);
    }
  };

  const handleAddMeal = () => {
    if (newMealName && newMealCalories) {
      addMeal(newMealName, parseInt(newMealCalories) || 0, newMealType);
      setAddModalVisible(false);
      setNewMealName('');
      setNewMealCalories('');
    }
  };

  const mealTypes = [
    { type: 'Breakfast', icon: 'sunny-outline' },
    { type: 'Lunch', icon: 'partly-sunny-outline' },
    { type: 'Dinner', icon: 'moon-outline' },
    { type: 'Snacks', icon: 'cafe-outline' }
  ];

  const totalCalories = meals.reduce((sum, meal) => sum + meal.calories, 0);
  const totalProtein = meals.reduce((sum, meal) => sum + meal.protein, 0);
  const totalCarbs = meals.reduce((sum, meal) => sum + meal.carbs, 0);
  const totalFat = meals.reduce((sum, meal) => sum + meal.fat, 0);

  // AI Insight State
  const [aiInsight, setAiInsight] = useState({
    title: "Analyzing Nutrition... 🤖",
    subtitle: "Aurora is reviewing your meals...",
    icon: "sparkles"
  });

  const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";
  const LLAMA_URL = "https://api.groq.com/openai/v1/chat/completions";

  useEffect(() => {
    const fetchInsight = async () => {
      try {
        const mealNames = meals.map(m => m.name).join(', ') || "No meals logged yet";
        
        const prompt = `You are Aurora, a premium AI health coach for a modern app.
User's Nutrition Data:
- Total Calories: ${totalCalories} kcal
- Macros: ${totalProtein}g Protein, ${totalCarbs}g Carbs, ${totalFat}g Fat
- Meals logged today: ${mealNames}

Generate a catchy, unique, and highly motivating insight based on their nutrition today.
CRITICAL RULES:
1. DO NOT simply repeat the numbers (the user can already see their calories and macros). Focus on the balance, the specific foods they ate, or energy levels.
2. Keep the subtitle punchy, conversational, and UNDER 15 words.
3. Make it sound like a premium health app (like MyFitnessPal or Apple Health). Focus on fueling, mindfulness, or recovery.

Respond ONLY with a raw JSON object matching this exact schema, with no markdown formatting:
{
  "title": "Short catchy title (e.g., Optimal Fuel 🥑)",
  "subtitle": "Punchy 1-sentence insight (e.g., Your high protein intake today is perfect for muscle recovery!)",
  "icon": "A valid Ionicons name (e.g., restaurant, nutrition, leaf, water, flame)"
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
            title: result.title || "Mindful Eating 🍽️",
            subtitle: result.subtitle || "Log your meals to get personalized nutrition insights.",
            icon: result.icon || "nutrition"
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
  }, [meals, totalCalories, totalProtein, totalCarbs, totalFat]);

  return (
    <View className="flex-1 bg-background">
      <LinearGradient colors={['#7f1d1d', '#9a3412', '#121212']} locations={[0, 0.3, 0.6]} style={{ flex: 1 }}>
        <View className="absolute w-full h-full bg-background/90" />
        
        {/* Header */}
        <View className="pt-16 pb-4 px-6 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="p-2 bg-white/10 rounded-full">
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text className="text-white text-xl font-bold tracking-wide">Nutrition</Text>
          <TouchableOpacity 
            onPress={() => {
              setNewMealType('Snacks');
              setAddModalVisible(true);
            }} 
            className="p-2 bg-orange-500 rounded-full"
          >
            <Ionicons name="add" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          
          {/* AI Insights */}
          <View className="bg-orange-500/20 p-4 rounded-2xl mb-8 border border-orange-500/30 flex-row items-center mt-2">
            <Ionicons name={aiInsight.icon as any} size={24} color="#f97316" className="mr-3" />
            <View className="ml-3 flex-1">
              <Text className="text-white font-bold text-base">{aiInsight.title}</Text>
              <Text className="text-textSecondary text-sm mt-1 leading-relaxed">
                {aiInsight.subtitle}
              </Text>
            </View>
          </View>

          {/* Daily Summary */}
          <View className="bg-surface/80 p-6 rounded-[32px] mb-8 border border-white/5 shadow-2xl relative overflow-hidden">
            <View className="absolute top-0 right-0 w-32 h-32 bg-orange-500/10 rounded-full blur-3xl" />
            
            <Text className="text-orange-400 font-bold tracking-widest text-xs uppercase mb-4 text-center">Daily Summary</Text>
            
            <View className="flex-row items-baseline justify-center mb-6">
              <Text className="text-white text-6xl font-light tracking-tighter">{totalCalories}</Text>
              <Text className="text-textSecondary text-xl font-light mx-2">kcal</Text>
            </View>

            <View className="flex-row justify-between pt-4 border-t border-white/10">
              <View className="items-center flex-1">
                <Text className="text-textSecondary text-[10px] uppercase tracking-widest font-bold mb-1">Protein</Text>
                <Text className="text-white text-lg font-bold">{isMetric ? `${totalProtein}g` : `${(totalProtein * 0.00220462).toFixed(2)}lbs`}</Text>
                <View className="w-full h-1 bg-white/10 rounded-full mt-2"><View className="h-full bg-blue-400 rounded-full w-[40%]" /></View>
              </View>
              <View className="w-[1px] bg-white/10 mx-3" />
              <View className="items-center flex-1">
                <Text className="text-textSecondary text-[10px] uppercase tracking-widest font-bold mb-1">Carbs</Text>
                <Text className="text-white text-lg font-bold">{isMetric ? `${totalCarbs}g` : `${(totalCarbs * 0.00220462).toFixed(2)}lbs`}</Text>
                <View className="w-full h-1 bg-white/10 rounded-full mt-2"><View className="h-full bg-green-400 rounded-full w-[30%]" /></View>
              </View>
              <View className="w-[1px] bg-white/10 mx-3" />
              <View className="items-center flex-1">
                <Text className="text-textSecondary text-[10px] uppercase tracking-widest font-bold mb-1">Fat</Text>
                <Text className="text-white text-lg font-bold">{isMetric ? `${totalFat}g` : `${(totalFat * 0.00220462).toFixed(2)}lbs`}</Text>
                <View className="w-full h-1 bg-white/10 rounded-full mt-2"><View className="h-full bg-yellow-400 rounded-full w-[60%]" /></View>
              </View>
            </View>
          </View>

          <Text className="text-white text-lg font-bold mb-4">Log a Meal</Text>
          <View className="flex-row flex-wrap justify-between mb-6">
            {mealTypes.map((meal) => (
              <TouchableOpacity 
                key={meal.type} 
                onPress={() => {
                  setNewMealType(meal.type as any);
                  setAddModalVisible(true);
                }}
                className="bg-surface items-center p-4 rounded-2xl border border-white/5 active:bg-orange-500/20 w-[48%] mb-3 shadow-sm"
              >
                <Ionicons name={meal.icon as any} size={28} color="#f97316" style={{ marginBottom: 8 }} />
                <Text className="text-white text-xs uppercase tracking-wider font-bold mt-2">{meal.type}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View className="flex-row justify-between items-end mb-4">
            <Text className="text-white text-lg font-bold">Today's Meals</Text>
            <Text className="text-orange-400 font-bold text-sm">{meals.length} Logged</Text>
          </View>

          <View className="mb-10">
            {meals.map((meal) => (
              <View key={meal.id} className="bg-surface/50 p-4 rounded-2xl mb-3 flex-row items-center justify-between border border-white/5">
                <View className="flex-row items-center">
                  <View className="w-12 h-12 rounded-full bg-white/5 items-center justify-center mr-4 border border-white/5">
                    <Ionicons name={meal.icon} size={20} color="#f97316" />
                  </View>
                  <View>
                    <Text className="text-white font-bold text-base mb-1">{meal.name}</Text>
                    <View className="flex-row items-center">
                      <Text className="text-textSecondary text-[10px] uppercase tracking-wider">{meal.type}</Text>
                      <View className="w-1 h-1 bg-white/20 rounded-full mx-2" />
                      <Text className="text-orange-400 text-xs font-bold">{meal.calories} kcal</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity onPress={() => { setSelectedMeal(meal); setActionMenuVisible(true); }} className="p-4 bg-white/5 rounded-full active:bg-white/10">
                  <Ionicons name="ellipsis-vertical" size={16} color="#bbb" />
                </TouchableOpacity>
              </View>
            ))}
            
            {meals.length === 0 && (
              <View className="items-center justify-center py-8 opacity-50">
                <Ionicons name="restaurant-outline" size={48} color="#888" />
                <Text className="text-textSecondary mt-4">No meals logged yet today.</Text>
              </View>
            )}
          </View>

        </ScrollView>

        {/* Action Menu Modal */}
        <Modal visible={isActionMenuVisible} transparent animationType="fade">
          <View className="flex-1 justify-end bg-black/60">
            <View className="bg-[#1E1E1E] rounded-t-3xl p-6 border-t border-white/10 pb-10">
              <View className="flex-row justify-between items-center mb-6">
                <Text className="text-white text-xl font-bold">{selectedMeal?.name}</Text>
                <TouchableOpacity onPress={() => setActionMenuVisible(false)} className="bg-white/10 p-2 rounded-full">
                  <Ionicons name="close" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
              
              <TouchableOpacity onPress={openEditModal} className="bg-surface p-4 rounded-xl mb-3 flex-row items-center border border-white/5 active:bg-white/10">
                <Ionicons name="create-outline" size={22} color="#60a5fa" className="mr-4" />
                <Text className="text-white font-semibold text-lg">Edit Meal</Text>
              </TouchableOpacity>
              
              <TouchableOpacity onPress={handleDelete} className="bg-red-500/10 p-4 rounded-xl flex-row items-center border border-red-500/20 active:bg-red-500/30">
                <Ionicons name="trash-outline" size={22} color="#ef4444" className="mr-4" />
                <Text className="text-red-400 font-semibold text-lg">Delete Meal</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Edit Modal */}
        <Modal visible={isEditModalVisible} transparent animationType="slide">
          <View className="flex-1 justify-center items-center bg-black/80 px-6">
            <View className="bg-[#1E1E1E] rounded-3xl p-6 w-full border border-white/10 shadow-2xl">
              <Text className="text-white text-xl font-bold mb-6 text-center">Edit Meal</Text>
              
              <Text className="text-textSecondary text-[10px] font-bold mb-2 uppercase tracking-wider">Meal Type</Text>
              <View className="flex-row justify-between mb-6 bg-surface p-1 rounded-xl border border-white/5">
                {mealTypes.map((meal) => (
                  <TouchableOpacity 
                    key={meal.type}
                    onPress={() => setEditType(meal.type as any)}
                    className={`flex-1 py-2 items-center rounded-lg ${editType === meal.type ? 'bg-orange-500 shadow-sm' : ''}`}
                  >
                    <Ionicons name={meal.icon as any} size={16} color={editType === meal.type ? '#FFF' : '#888'} />
                    <Text className={`text-[10px] uppercase font-bold mt-1 ${editType === meal.type ? 'text-white' : 'text-textSecondary'}`}>
                      {meal.type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View className="flex-row justify-between mb-4">
                <View className="flex-1 mr-2">
                  <Text className="text-textSecondary text-[10px] font-bold mb-1 uppercase tracking-wider">Calories</Text>
                  <TextInput value={String(editCalories || '')} onChangeText={setEditCalories} keyboardType="numeric" placeholderTextColor="#666" className="bg-surface text-white p-4 rounded-xl border border-white/5 font-bold text-lg" />
                </View>
                <View className="flex-1 ml-2">
                  <Text className="text-textSecondary text-[10px] font-bold mb-1 uppercase tracking-wider">Protein ({isMetric ? 'g' : 'lbs'})</Text>
                  <TextInput value={String(editProtein || '')} onChangeText={setEditProtein} keyboardType="numeric" placeholderTextColor="#666" className="bg-surface text-white p-4 rounded-xl border border-white/5 font-bold text-lg" />
                </View>
              </View>

              <View className="flex-row justify-between mb-8">
                <View className="flex-1 mr-2">
                  <Text className="text-textSecondary text-[10px] font-bold mb-1 uppercase tracking-wider">Carbs ({isMetric ? 'g' : 'lbs'})</Text>
                  <TextInput value={String(editCarbs || '')} onChangeText={setEditCarbs} keyboardType="numeric" placeholderTextColor="#666" className="bg-surface text-white p-4 rounded-xl border border-white/5 font-bold text-lg" />
                </View>
                <View className="flex-1 ml-2">
                  <Text className="text-textSecondary text-[10px] font-bold mb-1 uppercase tracking-wider">Fat ({isMetric ? 'g' : 'lbs'})</Text>
                  <TextInput value={String(editFat || '')} onChangeText={setEditFat} keyboardType="numeric" placeholderTextColor="#666" className="bg-surface text-white p-4 rounded-xl border border-white/5 font-bold text-lg" />
                </View>
              </View>

              <View className="flex-row justify-between">
                <TouchableOpacity onPress={() => setEditModalVisible(false)} className="flex-1 bg-surface p-4 rounded-xl mr-2 items-center border border-white/5">
                  <Text className="text-white font-bold">Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={saveEdits} className="flex-1 bg-orange-500 p-4 rounded-xl ml-2 items-center shadow-lg">
                  <Text className="text-white font-bold">Save Changes</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Add Meal Modal */}
        <Modal visible={isAddModalVisible} transparent animationType="slide">
          <View className="flex-1 justify-center items-center bg-black/80 px-6">
            <View className="bg-[#1E1E1E] rounded-3xl p-6 w-full border border-white/10 shadow-2xl">
              <Text className="text-white text-xl font-bold mb-6 text-center">Log {newMealType}</Text>
              
              <View className="mb-4">
                <Text className="text-textSecondary text-[10px] font-bold mb-1 uppercase tracking-wider">Meal Name</Text>
                <TextInput 
                  value={newMealName} 
                  onChangeText={setNewMealName} 
                  placeholder="e.g., Avocado Toast" 
                  placeholderTextColor="#666" 
                  className="bg-surface text-white p-4 rounded-xl border border-white/5 font-bold text-lg" 
                  autoFocus={true}
                />
              </View>

              <View className="mb-8">
                <Text className="text-textSecondary text-[10px] font-bold mb-1 uppercase tracking-wider">Calories</Text>
                <TextInput 
                  value={newMealCalories} 
                  onChangeText={setNewMealCalories} 
                  keyboardType="numeric" 
                  placeholder="e.g., 350" 
                  placeholderTextColor="#666" 
                  className="bg-surface text-white p-4 rounded-xl border border-white/5 font-bold text-lg" 
                />
              </View>

              <View className="flex-row justify-between">
                <TouchableOpacity onPress={() => setAddModalVisible(false)} className="flex-1 bg-surface p-4 rounded-xl mr-2 items-center border border-white/5">
                  <Text className="text-white font-bold">Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={handleAddMeal} 
                  className={`flex-1 p-4 rounded-xl ml-2 items-center shadow-lg ${newMealName && newMealCalories ? 'bg-orange-500' : 'bg-orange-500/50'}`}
                  disabled={!newMealName || !newMealCalories}
                >
                  <Text className="text-white font-bold">Save Meal</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

      </LinearGradient>
    </View>
  );
}
