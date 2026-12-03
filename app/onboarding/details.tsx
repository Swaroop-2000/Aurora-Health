import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, Modal, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlobalHealth, UserProfile } from '../../context/GlobalContext';

export default function DetailsScreen() {
  const { updateUserProfile } = useGlobalHealth();
  const [step, setStep] = useState(1);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // AI Review State
  const [isAiReviewModalVisible, setAiReviewModalVisible] = useState(false);
  const [aiReviewStatus, setAiReviewStatus] = useState<'loading' | 'feedback'>('loading');
  const [aiFeedback, setAiFeedback] = useState({ feedbackTitle: '', feedbackMessage: '', revisedGoal: '' });
  const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";

  // Form State
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  
  const [wakeUpTime, setWakeUpTime] = useState('');
  const [bedTime, setBedTime] = useState('');
  const [activityLevel, setActivityLevel] = useState('');
  const [dietaryPreference, setDietaryPreference] = useState('');
  const [occupationType, setOccupationType] = useState('');
  const [stressLevel, setStressLevel] = useState('');

  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [customGoal, setCustomGoal] = useState('');
  const [customGoalsList, setCustomGoalsList] = useState<string[]>([]);

  // Arrays
  const genders = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];
  const activityLevels = [
    { id: 'Sedentary', desc: 'Little to no exercise' },
    { id: 'Light', desc: 'Light exercise 1-3 days/week' },
    { id: 'Moderate', desc: 'Moderate exercise 3-5 days/week' },
    { id: 'Very Active', desc: 'Hard exercise 6-7 days/week' }
  ];
  const dietaryPreferences = ['None', 'Vegetarian', 'Vegan', 'Keto', 'Paleo', 'Pescatarian'];
  const stressLevels = ['Low', 'Moderate', 'High', 'Very High'];
  const goalsList = [
    'Improve Hydration', 'Sleep Better', 'Build Better Habits', 'Eat Healthier',
    'Improve Energy Levels', 'Improve Consistency', 'Reduce Stress', 'Gain Muscle',
    'Lose Weight', 'Improve Flexibility', 'Boost Immunity', 'Mental Clarity'
  ];

  const allGoals = [...goalsList, ...customGoalsList];

  const toggleGoal = (goal: string) => {
    if (selectedGoals.includes(goal)) {
      setSelectedGoals(selectedGoals.filter(g => g !== goal));
    } else {
      setSelectedGoals([...selectedGoals, goal]);
    }
  };

  const handleAddCustomGoal = () => {
    const trimmed = customGoal.trim();
    if (trimmed.length > 0 && !allGoals.includes(trimmed)) {
      setCustomGoalsList([...customGoalsList, trimmed]);
      setSelectedGoals([...selectedGoals, trimmed]);
      setCustomGoal('');
      setErrorMsg('');
    }
  };

  const validateStep = () => {
    if (step === 1) {
      if (!name.trim()) return "Please enter your name.";
      if (/\d/.test(name)) return "Name cannot contain numbers.";
      if (!age || isNaN(Number(age)) || Number(age) < 10 || Number(age) > 120) return "Please enter a valid age (10-120).";
      if (!height || isNaN(Number(height)) || Number(height) < 50 || Number(height) > 300) return "Please enter a valid height (50-300 cm).";
      if (!weight || isNaN(Number(weight)) || Number(weight) < 20 || Number(weight) > 500) return "Please enter a valid weight (20-500 kg).";
      if (!gender) return "Please select your gender.";
    } else if (step === 2) {
      if (!wakeUpTime.trim()) return "Please enter your typical wake-up time.";
      if (!bedTime.trim()) return "Please enter your typical bedtime.";
      if (!activityLevel) return "Please select an activity level.";
      if (!dietaryPreference) return "Please select a dietary preference.";
      if (!stressLevel) return "Please select your current stress level.";
    } else if (step === 3) {
      if (selectedGoals.length === 0) return "Please select at least one health goal to continue.";
    }
    return null;
  };

  const handleNext = async () => {
    const error = validateStep();
    if (error) {
      setErrorMsg(error);
      return;
    }
    setErrorMsg('');

    if (step < 3) {
      setStep(step + 1);
    } else {
      const profile: UserProfile = {
        name, age, gender, height, weight,
        wakeUpTime, bedTime, activityLevel, dietaryPreference, occupationType, stressLevel,
        healthGoals: selectedGoals
      };

      if (selectedGoals.length > 0) {
        setAiReviewModalVisible(true);
        setAiReviewStatus('loading');
        
        try {
          const prompt = `You are Aurora, a premium AI health coach.
The user's profile: ${age}yo, ${activityLevel} activity, ${stressLevel} stress.
Their goals: ${selectedGoals.join(', ')}.

Analyze their custom goals for realism and sustainability. 
If they selected basic goals like "Improve Hydration" or "Sleep Better", it's automatically VALID. 
If they entered a highly ambitious or unrealistic custom goal (e.g., "Lose 50 lbs in a week", "Run a marathon tomorrow without training"), set isValid to false and provide constructive feedback.

Respond ONLY with a raw JSON object:
{
  "isValid": true or false,
  "feedbackTitle": "A catchy title if invalid (e.g. 'Ambitious but tough')",
  "feedbackMessage": "A 1-sentence friendly explanation of why it might be too much",
  "revisedGoal": "A healthier, safer alternative goal"
}`;

          const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${GROQ_TOKEN}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "llama-3.3-70b-versatile",
              messages: [{ role: "user", content: prompt }],
              temperature: 0.5,
              response_format: { type: "json_object" }
            })
          });

          if (response.ok) {
            const data = await response.json();
            const result = JSON.parse(data.choices?.[0]?.message?.content || "{}");
            
            if (result.isValid === false) {
              setAiFeedback(result);
              setAiReviewStatus('feedback');
              return; // Pause for user input
            }
          }
        } catch (error) {
          console.log("AI Validation failed, skipping to next step");
        }
      }

      setAiReviewModalVisible(false);
      updateUserProfile(profile);
      router.replace('/onboarding/calculating');
    }
  };

  const acceptRevisedGoal = () => {
    const newGoals = [...selectedGoals.filter(g => !customGoalsList.includes(g)), aiFeedback.revisedGoal];
    setAiReviewModalVisible(false);
    updateUserProfile({
      name, age, gender, height, weight,
      wakeUpTime, bedTime, activityLevel, dietaryPreference, occupationType, stressLevel,
      healthGoals: newGoals
    });
    router.replace('/onboarding/calculating');
  };

  const keepOriginalGoal = () => {
    setAiReviewModalVisible(false);
    updateUserProfile({
      name, age, gender, height, weight,
      wakeUpTime, bedTime, activityLevel, dietaryPreference, occupationType, stressLevel,
      healthGoals: selectedGoals
    });
    router.replace('/onboarding/calculating');
  };

  const handleBack = () => {
    setErrorMsg('');
    if (step > 1) {
      setStep(step - 1);
    } else {
      router.back();
    }
  };

  const renderStep1 = () => (
    <View className="mb-10" style={{ gap: 20 }}>
      <View>
        <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">What's your name?</Text>
        <TextInput 
          value={name} onChangeText={(t) => { setName(t); setErrorMsg(''); }} placeholder="John Doe" placeholderTextColor="#666" 
          onFocus={() => setFocusedInput('name')} onBlur={() => setFocusedInput(null)}
          className={`text-white p-4 rounded-2xl text-lg border ${focusedInput === 'name' ? 'bg-primary/10 border-primary' : 'bg-surface border-white/5'}`} 
        />
      </View>
      <View className="flex-row" style={{ gap: 16 }}>
        <View className="flex-1">
          <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Age</Text>
          <TextInput 
            value={age} onChangeText={(t) => { setAge(t); setErrorMsg(''); }} keyboardType="numeric" placeholder="25" placeholderTextColor="#666" 
            onFocus={() => setFocusedInput('age')} onBlur={() => setFocusedInput(null)}
            className={`text-white p-4 rounded-2xl text-lg border ${focusedInput === 'age' ? 'bg-primary/10 border-primary' : 'bg-surface border-white/5'}`} 
          />
        </View>
        <View className="flex-1">
          <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Height (cm)</Text>
          <TextInput 
            value={height} onChangeText={(t) => { setHeight(t); setErrorMsg(''); }} keyboardType="numeric" placeholder="175" placeholderTextColor="#666" 
            onFocus={() => setFocusedInput('height')} onBlur={() => setFocusedInput(null)}
            className={`text-white p-4 rounded-2xl text-lg border ${focusedInput === 'height' ? 'bg-primary/10 border-primary' : 'bg-surface border-white/5'}`} 
          />
        </View>
        <View className="flex-1">
          <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Weight (kg)</Text>
          <TextInput 
            value={weight} onChangeText={(t) => { setWeight(t); setErrorMsg(''); }} keyboardType="numeric" placeholder="70" placeholderTextColor="#666" 
            onFocus={() => setFocusedInput('weight')} onBlur={() => setFocusedInput(null)}
            className={`text-white p-4 rounded-2xl text-lg border ${focusedInput === 'weight' ? 'bg-primary/10 border-primary' : 'bg-surface border-white/5'}`} 
          />
        </View>
      </View>
      <View>
        <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Gender</Text>
        <View className="flex-row flex-wrap" style={{ gap: 10 }}>
          {genders.map(g => (
            <TouchableOpacity 
              key={g} 
              onPress={() => { setGender(g); setErrorMsg(''); }}
              className={`px-4 py-3 rounded-xl border ${gender === g ? 'bg-primary/20 border-primary' : 'bg-surface border-white/5'}`}
            >
              <Text className={`${gender === g ? 'text-primary font-bold' : 'text-white'}`}>{g}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderStep2 = () => (
    <View className="mb-10" style={{ gap: 24 }}>
      <View className="flex-row" style={{ gap: 16 }}>
        <View className="flex-1">
          <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Wake-up Time</Text>
          <TextInput 
            value={wakeUpTime} onChangeText={(t) => { setWakeUpTime(t); setErrorMsg(''); }} placeholder="07:00 AM" placeholderTextColor="#666" 
            onFocus={() => setFocusedInput('wakeUpTime')} onBlur={() => setFocusedInput(null)}
            className={`text-white p-4 rounded-2xl text-lg border ${focusedInput === 'wakeUpTime' ? 'bg-primary/10 border-primary' : 'bg-surface border-white/5'}`} 
          />
        </View>
        <View className="flex-1">
          <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Bedtime</Text>
          <TextInput 
            value={bedTime} onChangeText={(t) => { setBedTime(t); setErrorMsg(''); }} placeholder="10:30 PM" placeholderTextColor="#666" 
            onFocus={() => setFocusedInput('bedTime')} onBlur={() => setFocusedInput(null)}
            className={`text-white p-4 rounded-2xl text-lg border ${focusedInput === 'bedTime' ? 'bg-primary/10 border-primary' : 'bg-surface border-white/5'}`} 
          />
        </View>
      </View>
      
      <View>
        <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Activity Level</Text>
        <View style={{ gap: 10 }}>
          {activityLevels.map(level => (
            <TouchableOpacity 
              key={level.id} 
              onPress={() => { setActivityLevel(level.id); setErrorMsg(''); }}
              className={`p-4 rounded-2xl border flex-row items-center ${activityLevel === level.id ? 'bg-primary/20 border-primary' : 'bg-surface border-white/5'}`}
            >
              <View className={`w-5 h-5 rounded-full border-2 mr-3 items-center justify-center ${activityLevel === level.id ? 'border-primary' : 'border-white/30'}`}>
                {activityLevel === level.id && <View className="w-2.5 h-2.5 rounded-full bg-primary" />}
              </View>
              <View>
                <Text className={`font-bold text-lg ${activityLevel === level.id ? 'text-primary' : 'text-white'}`}>{level.id}</Text>
                <Text className="text-textMuted text-xs">{level.desc}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View>
        <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Dietary Preference</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
          {dietaryPreferences.map(pref => (
            <TouchableOpacity 
              key={pref} 
              onPress={() => { setDietaryPreference(pref); setErrorMsg(''); }}
              className={`px-4 py-2 rounded-xl border mr-2 ${dietaryPreference === pref ? 'bg-green-500/20 border-green-500' : 'bg-surface border-white/5'}`}
            >
              <Text className={`${dietaryPreference === pref ? 'text-green-400 font-bold' : 'text-white'}`}>{pref}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View>
        <Text className="text-textSecondary text-xs uppercase tracking-widest font-bold mb-2 ml-1">Stress Level</Text>
        <View className="flex-row flex-wrap" style={{ gap: 10 }}>
          {stressLevels.map(level => (
            <TouchableOpacity 
              key={level} 
              onPress={() => { setStressLevel(level); setErrorMsg(''); }}
              className={`px-4 py-3 rounded-xl border flex-1 items-center ${stressLevel === level ? 'bg-orange-500/20 border-orange-500' : 'bg-surface border-white/5'}`}
            >
              <Text className={`${stressLevel === level ? 'text-orange-400 font-bold' : 'text-white'}`}>{level}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View className="mb-10">
      <Text className="text-textSecondary text-sm mb-4">Select all that apply. We'll tailor your insights accordingly.</Text>
      
      <View className={`flex-row items-center border p-1 rounded-2xl mb-6 ${focusedInput === 'customGoal' ? 'bg-primary/10 border-primary' : 'bg-surface border-white/5'}`}>
        <TextInput 
          value={customGoal} 
          onChangeText={setCustomGoal} 
          placeholder="Add a custom goal..." 
          placeholderTextColor="#666" 
          onFocus={() => setFocusedInput('customGoal')}
          onBlur={() => setFocusedInput(null)}
          className="flex-1 text-white p-4 text-base" 
        />
        <TouchableOpacity 
          onPress={handleAddCustomGoal}
          className="bg-primary/20 w-12 h-12 rounded-xl items-center justify-center mr-1 border border-primary/30"
        >
          <Ionicons name="add" size={24} color="#03DAC6" />
        </TouchableOpacity>
      </View>

      <View className="flex-row flex-wrap justify-between" style={{ gap: 10 }}>
        {allGoals.map(goal => {
          const isSelected = selectedGoals.includes(goal);
          return (
            <TouchableOpacity 
              key={goal} 
              onPress={() => toggleGoal(goal)}
              style={{ width: '48%' }}
              className={`p-4 rounded-2xl border ${isSelected ? 'bg-primary/20 border-primary' : 'bg-surface border-white/5'}`}
            >
              <View className="flex-row items-center justify-between mb-2">
                <Ionicons name={isSelected ? "checkmark-circle" : "ellipse-outline"} size={20} color={isSelected ? "#03DAC6" : "#666"} />
              </View>
              <Text className={`font-bold ${isSelected ? 'text-white' : 'text-textSecondary'}`}>{goal}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const getStepTitle = () => {
    switch(step) {
      case 1: return "Personal Info";
      case 2: return "Lifestyle";
      case 3: return "Health Goals";
      default: return "";
    }
  };

  const getStepSubtitle = () => {
    switch(step) {
      case 1: return "Let's personalize your experience.";
      case 2: return "Tell us about your daily routines.";
      case 3: return "What do you want to achieve?";
      default: return "";
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-background">
      <LinearGradient colors={['#1e1b4b', '#121212']} locations={[0, 0.4]} style={{ flex: 1 }}>
        <View className="pt-16 px-6 pb-4 flex-row items-center">
          <TouchableOpacity onPress={handleBack} className="w-10 h-10 bg-white/10 rounded-full items-center justify-center">
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </TouchableOpacity>
          <View className="flex-1 flex-row justify-center" style={{ gap: 8 }}>
            {[1, 2, 3].map(i => (
              <View key={i} className={`h-1.5 rounded-full ${i === step ? 'w-8 bg-primary' : i < step ? 'w-4 bg-primary/50' : 'w-4 bg-white/10'}`} />
            ))}
          </View>
          <View className="w-10 h-10" />
        </View>

        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          <Text className="text-white text-4xl font-bold mt-4 mb-2">{getStepTitle()}</Text>
          <Text className="text-textMuted text-lg mb-8">{getStepSubtitle()}</Text>
          
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          
          {errorMsg ? (
            <View className="relative overflow-hidden p-4 rounded-2xl mb-6 flex-row items-center border border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.2)]">
              <View className="absolute inset-0 bg-red-500/10" />
              <View className="absolute top-0 left-0 right-0 h-[40%] bg-white/5" />
              <Ionicons name="alert-circle" size={24} color="#ef4444" style={{ marginRight: 12 }} />
              <Text className="text-white font-semibold flex-1 tracking-wide">{errorMsg}</Text>
            </View>
          ) : null}

          <TouchableOpacity 
            className="bg-primary py-4 rounded-full items-center shadow-lg mb-10"
            onPress={handleNext}
          >
            <Text className="text-background font-bold text-lg">{step === 3 ? "Complete Setup" : "Continue"}</Text>
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>

      {/* Premium AI Goal Review Modal */}
      <Modal visible={isAiReviewModalVisible} transparent={true} animationType="fade">
        <View className="flex-1 justify-center items-center px-6" style={{ backgroundColor: 'rgba(0,0,0,0.85)' }}>
          <View className={`w-full rounded-3xl p-6 shadow-2xl items-center overflow-hidden relative border ${aiReviewStatus === 'loading' ? 'border-primary/40 shadow-[0_0_30px_rgba(3,218,198,0.2)]' : 'border-orange-500/40 shadow-[0_0_40px_rgba(249,115,22,0.3)]'}`}>
            <View className="absolute inset-0 bg-[#121212]" />
            <View className={`absolute inset-0 ${aiReviewStatus === 'loading' ? 'bg-primary/5' : 'bg-orange-500/10'}`} />
            <View className="absolute top-0 left-0 right-0 h-32 bg-white/5" />
            <View className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
            
            {aiReviewStatus === 'loading' ? (
              <View className="items-center py-8 z-10">
                <View className="w-20 h-20 rounded-full bg-primary/10 items-center justify-center mb-6 border border-primary/30 shadow-[0_0_15px_rgba(3,218,198,0.4)] relative overflow-hidden">
                  <View className="absolute top-0 left-0 right-0 h-1/2 bg-white/10" />
                  <ActivityIndicator size="large" color="#03DAC6" />
                </View>
                <Text className="text-white text-xl font-bold mb-2 text-center tracking-wide">Aurora is reviewing...</Text>
                <Text className="text-textSecondary text-center">Analyzing goals for realism and sustainability.</Text>
              </View>
            ) : (
              <View className="items-center w-full z-10">
                <View className="w-20 h-20 rounded-full bg-orange-500/20 items-center justify-center mb-6 border border-orange-500/50 shadow-[0_0_20px_rgba(249,115,22,0.5)] relative overflow-hidden">
                  <View className="absolute top-0 left-0 right-0 h-1/2 bg-white/20" />
                  <Ionicons name="warning" size={36} color="#f97316" />
                </View>
                <Text className="text-white text-2xl font-bold mb-2 text-center tracking-wide">{aiFeedback.feedbackTitle}</Text>
                <Text className="text-gray-300 text-center text-base mb-8 leading-relaxed">
                  {aiFeedback.feedbackMessage}
                </Text>

                <View className="w-full relative overflow-hidden p-5 rounded-2xl border border-white/10 mb-8 shadow-lg">
                  <View className="absolute inset-0 bg-white/5" />
                  <View className="absolute top-0 left-0 right-0 h-1/2 bg-white/5" />
                  <Text className="text-textSecondary text-xs uppercase font-bold tracking-widest mb-2">Aurora Suggests:</Text>
                  <Text className="text-primary font-bold text-lg">{aiFeedback.revisedGoal}</Text>
                </View>

                <TouchableOpacity onPress={acceptRevisedGoal} className="bg-primary w-full py-4 rounded-xl items-center mb-3 shadow-[0_4px_15px_rgba(3,218,198,0.4)] relative overflow-hidden">
                  <View className="absolute top-0 left-0 right-0 h-1/2 bg-white/20" />
                  <Text className="text-background font-bold text-lg tracking-wide">Accept Revised Goal</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={keepOriginalGoal} className="w-full py-4 rounded-xl items-center border border-white/20 active:bg-white/10 relative overflow-hidden">
                  <Text className="text-gray-300 font-bold tracking-wide">Keep My Original Goal</Text>
                </TouchableOpacity>
              </View>
            )}
            
          </View>
        </View>
      </Modal>

    </KeyboardAvoidingView>
  );
}

