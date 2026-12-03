import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Platform, Keyboard, Alert, Image, Modal, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalHealth } from '../../context/GlobalContext';
import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { auth, db } from '../../firebaseConfig';
import { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy } from 'firebase/firestore';

export interface Attachment {
  uri: string;
  type: 'image' | 'document';
  name?: string;
}

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  attachments?: Attachment[];
}

const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";
const WHISPER_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const LLAMA_URL = "https://api.groq.com/openai/v1/chat/completions";

const DancingLines = ({ isAnimating, isProcessing }: { isAnimating: boolean, isProcessing: boolean }) => {
  const line1 = useSharedValue(0.4);
  const line2 = useSharedValue(0.8);
  const line3 = useSharedValue(0.5);
  const line4 = useSharedValue(0.9);

  useEffect(() => {
    if (isAnimating) {
      line1.value = withRepeat(withTiming(1, { duration: 250 }), -1, true);
      line2.value = withRepeat(withTiming(0.2, { duration: 350 }), -1, true);
      line3.value = withRepeat(withTiming(1, { duration: 300 }), -1, true);
      line4.value = withRepeat(withTiming(0.3, { duration: 200 }), -1, true);
    } else if (isProcessing) {
      line1.value = withRepeat(withTiming(0.6, { duration: 600 }), -1, true);
      line2.value = withRepeat(withTiming(0.6, { duration: 600 }), -1, true);
      line3.value = withRepeat(withTiming(0.6, { duration: 600 }), -1, true);
      line4.value = withRepeat(withTiming(0.6, { duration: 600 }), -1, true);
    } else {
      line1.value = withTiming(0.4);
      line2.value = withTiming(0.8);
      line3.value = withTiming(0.5);
      line4.value = withTiming(0.9);
    }
  }, [isAnimating, isProcessing]);

  const s1 = useAnimatedStyle(() => ({ transform: [{ scaleY: line1.value }] }));
  const s2 = useAnimatedStyle(() => ({ transform: [{ scaleY: line2.value }] }));
  const s3 = useAnimatedStyle(() => ({ transform: [{ scaleY: line3.value }] }));
  const s4 = useAnimatedStyle(() => ({ transform: [{ scaleY: line4.value }] }));

  return (
    <View className="flex-row items-center justify-center h-4">
      <Animated.View style={[s1, { width: 3, height: '100%', backgroundColor: 'white', borderRadius: 2, marginHorizontal: 1.5 }]} />
      <Animated.View style={[s2, { width: 3, height: '100%', backgroundColor: 'white', borderRadius: 2, marginHorizontal: 1.5 }]} />
      <Animated.View style={[s3, { width: 3, height: '100%', backgroundColor: 'white', borderRadius: 2, marginHorizontal: 1.5 }]} />
      <Animated.View style={[s4, { width: 3, height: '100%', backgroundColor: 'white', borderRadius: 2, marginHorizontal: 1.5 }]} />
    </View>
  );
};

export default function CompanionScreen() {
  const { 
    hydrationAmount, dailyGoal, addHydration, 
    sleepHours, addSleep,
    habits, createHabit, completeHabit,
    meals, addMeal, updateMeal, deleteMeal,
    userProfile, healthMemories, userUid
  } = useGlobalHealth();

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | undefined>();
  const [isRecordingStatus, setIsRecordingStatus] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isCameraModalVisible, setIsCameraModalVisible] = useState(false);
  const [chatSessions, setChatSessions] = useState<{id: string, timestamp: number, messages: Message[]}[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [isMessageOptionsVisible, setIsMessageOptionsVisible] = useState(false);
  const [isNewChatModalVisible, setIsNewChatModalVisible] = useState(false);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false);
  const [currentChatId, setCurrentChatId] = useState<string>(Date.now().toString());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(new Set());
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const skipNextSaveRef = useRef(false);

  // 1. Initial Load: Listen to Firestore subcollection for chat history
  useEffect(() => {
    if (!userUid) return;
    
    const q = query(
      collection(db, 'users', userUid, 'chats'),
      orderBy('timestamp', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedSessions: {id: string, timestamp: number, messages: Message[]}[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        loadedSessions.push({
          id: docSnap.id,
          timestamp: data.timestamp,
          messages: data.messages || []
        });
      });
      setChatSessions(loadedSessions);
    });

    return () => unsubscribe();
  }, [userUid]);

  // 2. Saving Sessions: Write to Firestore subcollection
  useEffect(() => {
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (messages.length > 1 && userUid) {
      const chatRef = doc(db, 'users', userUid, 'chats', currentChatId);
      // We don't need to await this inside the effect, it saves in the background
      setDoc(chatRef, {
        timestamp: Date.now(),
        messages: messages
      }, { merge: true }).catch(console.error);
    }
  }, [messages, currentChatId]);

  const handleCameraPress = () => {
    Keyboard.dismiss();
    setIsCameraModalVisible(true);
  };

  const handleDocumentPress = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newAttachments = result.assets.map((asset: any) => ({ uri: asset.uri, type: 'document' as const, name: asset.name || 'Document' }));
        setAttachments(prev => [...prev, ...newAttachments]);
      }
    } catch (error: any) {
      console.log("Error picking document:", error);
      Alert.alert("Document Error", error.message || "Failed to pick document");
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  // (Removed old central orb animation)

  // ==========================================
  // HUGGING FACE NLP (AGENTIC ACTION PARSER)
  // ==========================================
  const executeAgenticAction = async (text: string, currentAttachments?: Attachment[]) => {
    try {
      if (GROQ_TOKEN === "YOUR_GROQ_API_KEY_HERE") {
        throw new Error("Please put your Groq API Key in the code!");
      }

      let visionPayloads: string[] = [];
      let fileNames = "";

      if (currentAttachments && currentAttachments.length > 0) {
        fileNames = currentAttachments.map(a => a.name || (a.type === 'image' ? 'Image' : 'Document')).join(', ');
        const imageAtts = currentAttachments.filter(a => a.type === 'image');
        for (const img of imageAtts) {
          const base64 = await FileSystem.readAsStringAsync(img.uri, { encoding: 'base64' });
          visionPayloads.push(`data:image/jpeg;base64,${base64}`);
        }
      }

      let userContext = `Current User Data:
Hydration: ${hydrationAmount}ml / ${dailyGoal}ml
Sleep: ${sleepHours} hours
Habits: ${habits.map(h => h.name + ' (' + h.status + ')').join(', ')}
Meals today: ${meals.length} (${meals.reduce((sum, m) => sum + m.calories, 0)} calories). Detailed Meal List: ${JSON.stringify(meals.map(m => ({ id: m.id, type: m.type, name: m.name, cals: m.calories, prot: m.protein, carb: m.carbs, fat: m.fat })))}

Aurora's Core Memories of this User:
${healthMemories && healthMemories.length > 0 ? healthMemories.map(m => '- ' + m).join('\n') : 'No deep observations yet.'}

Recent Conversation History:
${messages.slice(-8).map(msg => `${msg.sender === 'user' ? 'User' : 'Aurora'}: ${msg.text}`).join('\n')}`;

      const prompt = `You are Aurora, a premium AI health coach. Analyze the user's input and any attached images/files.
${userContext}
CRITICAL INSTRUCTIONS FOR ATTACHMENTS (IF PROVIDED IN THIS MESSAGE):
If the user attached a NEW image or document in their current message, evaluate if it is related to health, wellness, fitness, medical data, or nutrition.
If it is NOT related to health (e.g. a car, a landscape, unrelated work documents), your 'response' MUST say: "This document does not appear to be health-related. Please upload health, nutrition, or fitness documents."
If it IS related to health, extract the data (or simulate extracting if you only have the filename), give useful insights, ask if they want to adapt those habits or goals, and continue the conversation.
If NO file is attached, just answer their question normally using the conversation history.

You must return ONLY a raw JSON object matching this exact schema:
{
  "action": "addHydration" | "addSleep" | "completeHabit" | "createHabit" | "addMeal" | "updateMeal" | "deleteMeal" | "none",
  "amount": number (e.g., ml, hours, calories. 0 if none),
  "name": "string (e.g., habit name or meal name)",
  "mealId": "string (the exact ID of the meal if updating or deleting, otherwise empty)",
  "mealType": "Breakfast" | "Lunch" | "Dinner" | "Snacks",
  "protein": number (grams of protein, if available),
  "carbs": number (grams of carbs, if available),
  "fat": number (grams of fat, if available),
  "response": "A natural, encouraging conversational response based on the rules above."
}`;

      let apiMessages: any[] = [];
      let modelToUse = "openai/gpt-oss-120b";

      if (visionPayloads.length > 0) {
        modelToUse = "qwen/qwen3.8-27b";
        const contentArray: any[] = [
          { type: "text", text: prompt + "\n\nUser text: " + (text ? `[Attached Files: ${fileNames}] ${text}` : `[Attached Files: ${fileNames}] Please analyze this.`) }
        ];
        for (const payload of visionPayloads) {
          contentArray.push({ type: "image_url", "image_url": { "url": payload } });
        }
        apiMessages.push({
          role: "user",
          content: contentArray
        });
      } else {
        apiMessages.push({ role: "system", content: prompt });
        apiMessages.push({
          role: "user",
          content: currentAttachments && currentAttachments.length > 0 ? `[Attached Files: ${fileNames}]\n${text}` : text
        });
      }

      const requestBody: any = {
        model: modelToUse,
        messages: apiMessages,
        temperature: 0.1,
        max_tokens: 2048
      };

      if (visionPayloads.length === 0) {
        requestBody.response_format = { type: "json_object" };
        requestBody.reasoning_effort = "low";
      }

      const response = await fetch(LLAMA_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
         const errText = await response.text();
         throw new Error(`Groq LLM failed: ${errText}`);
      }

      const data = await response.json();
      const generatedText = data.choices?.[0]?.message?.content || "{}";
      
      // Clean up LLM output to grab JSON
      const jsonStart = generatedText.indexOf('{');
      const jsonEnd = generatedText.lastIndexOf('}') + 1;
      const jsonStr = generatedText.substring(jsonStart, jsonEnd);
      
      const result = JSON.parse(jsonStr);

      // Execute State Changes
      if (result.action === 'addHydration') addHydration(Number(result.amount) || 250);
      if (result.action === 'addSleep') addSleep(Number(result.amount) || 8);
      if (result.action === 'completeHabit') completeHabit(result.name || '');
      if (result.action === 'createHabit') createHabit(result.name || 'New Habit');
      if (result.action === 'addMeal') {
        const customMacros = (result.protein !== undefined || result.carbs !== undefined || result.fat !== undefined) ? {
          protein: Number(result.protein) || 0,
          carbs: Number(result.carbs) || 0,
          fat: Number(result.fat) || 0
        } : undefined;
        addMeal(result.name || 'Snack', Number(result.amount) || 200, result.mealType || 'Snacks', customMacros);
      }
      if (result.action === 'updateMeal' && result.mealId) {
        const updates: any = {};
        if (result.name) updates.name = result.name;
        if (result.amount) updates.calories = Number(result.amount);
        if (result.mealType) updates.type = result.mealType;
        if (result.protein !== undefined) updates.protein = Number(result.protein);
        if (result.carbs !== undefined) updates.carbs = Number(result.carbs);
        if (result.fat !== undefined) updates.fat = Number(result.fat);
        updateMeal(result.mealId, updates);
      }
      if (result.action === 'deleteMeal' && result.mealId) {
        deleteMeal(result.mealId);
      }

      const aiResponseText = result.response || "Got it! I've updated your dashboard.";
      const finalResponse = aiResponseText;
      
      const aiMsg: Message = { id: Date.now().toString(), sender: 'ai', text: finalResponse };
      
      setMessages(prev => [...prev, aiMsg]);
      Speech.speak(aiResponseText, { pitch: 1.05, rate: 0.95 });

    } catch (error: any) {
      console.log("Groq API Failed, using offline NLP fallback:", error.message || error);
      Alert.alert("AI Error Details", error.message || "Failed to process image.");
      
      const textLower = text.toLowerCase();
      let action = "none";
      let amount = 0;
      let responseText = "I heard you, but I couldn't quite figure out the health action. Tell me if you drank water, slept, or finished a habit!";

      const wordToNum: {[key: string]: number} = {
        'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
        'eleven': 11, 'twelve': 12, 'half': 0.5
      };

      const parseAmount = (regex: RegExp) => {
        const match = textLower.match(regex);
        if (match) {
          if (!isNaN(parseInt(match[1]))) return parseInt(match[1]);
          if (wordToNum[match[1]]) return wordToNum[match[1]];
        }
        return null;
      };

      if (textLower.includes("water") || textLower.includes("drink") || textLower.includes("hydration") || textLower.includes("drank")) {
        action = "addHydration";
        const val = parseAmount(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(ml|liters|cups|ounces|oz)/);
        amount = val || 250;
        responseText = `Got it! I've logged ${amount} for your hydration. Great job drinking water!`;
        addHydration(amount);
      } else if (textLower.includes("sleep") || textLower.includes("slept") || textLower.includes("nap") || textLower.includes("bed") || textLower.includes("sleepy")) {
        action = "addSleep";
        const val = parseAmount(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half)\s*(hours|hrs|h|hour)/);
        amount = val || 8;
        responseText = `Awesome. I've logged ${amount} hours of sleep for you. Rest is so important!`;
        addSleep(amount);
      } else if (textLower.includes("habit") || textLower.includes("completed") || textLower.includes("finished") || textLower.includes("did my")) {
        action = "addHabit";
        responseText = "Way to go! I've checked off your habit for today. Keep up the momentum!";
        addHabit();
      } else if (textLower.includes("hello") || textLower.includes("hi ") || textLower.includes("hey ") || textLower.includes("what are you doing") || textLower.includes("valeu")) {
        responseText = "Hello there! I'm Aurora, your AI health coach. Tell me if you drank water, slept well, or finished a habit today!";
      }

      const finalResponse = responseText;
      setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'ai', text: finalResponse }]);
      Speech.speak(responseText, { pitch: 1.05, rate: 0.95 });
    }
  };

  // ==========================================
  // EXPO-AV + HUGGING FACE WHISPER (STT)
  // ==========================================
  const startRecording = async () => {
    try {
      if (GROQ_TOKEN === "YOUR_GROQ_API_KEY_HERE") {
        Alert.alert("API Token Missing", "Please get a free Groq API key and paste it into line 16!");
        return;
      }
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);
      setIsRecordingStatus(true);
    } catch (err) {
      Alert.alert('Failed to start recording', err.message);
    }
  };

  const stopRecording = async () => {
    setIsRecordingStatus(false);
    if (!recording) return;
    setIsProcessing(true);

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(undefined);

      if (!uri) throw new Error("No audio URI.");

      // Groq requires multipart/form-data for audio
      const formData = new FormData();
      formData.append("file", {
        uri: uri,
        name: "audio.m4a",
        type: "audio/m4a"
      } as any);
      formData.append("model", "whisper-large-v3-turbo");

      // Send Audio to Groq Whisper
      const whisperRes = await fetch(WHISPER_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_TOKEN}`,
        },
        body: formData
      });

      if (!whisperRes.ok) {
        const errText = await whisperRes.text();
        throw new Error("Groq Whisper failed: " + errText);
      }

      const whisperData = await whisperRes.json();
      const transcript = whisperData.text || "";

      if (!transcript.trim()) {
        throw new Error("No speech detected.");
      }

      // Add user transcript to UI
      setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'user', text: transcript }]);

      // Send to NLP Agent
      await executeAgenticAction(transcript);

    } catch (error: any) {
      console.log("Audio Error:", error.message || error);
      Alert.alert("Audio Error", error.message || "Failed to process audio. Try typing instead.");
    } finally {
      setIsProcessing(false);
    }
  };

  // ==========================================
  // TEXT INPUT FALLBACK
  // ==========================================
  const handleOrbPress = () => {
    if (isRecordingStatus) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleSendText = async () => {
    if ((!inputText.trim() && attachments.length === 0) || isProcessing) return;
    
    const userText = inputText.trim();
    const newMsg: Message = { 
      id: Date.now().toString(), 
      sender: 'user', 
      text: userText
    };
    if (attachments.length > 0) {
      newMsg.attachments = [...attachments];
    }

    setMessages(prev => [...prev, newMsg]);
    setInputText('');
    setAttachments([]);
    Keyboard.dismiss();
    setIsProcessing(true);

    if (userText || attachments.length > 0) {
      await executeAgenticAction(userText, newMsg.attachments);
      setIsProcessing(false);
    }
  };

  const handleSendSuggested = async (text: string) => {
    const newMsg: Message = { id: Date.now().toString(), sender: 'user', text };
    setMessages(prev => [...prev, newMsg]);
    setIsProcessing(true);
    await executeAgenticAction(text);
    setIsProcessing(false);
  };

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1, backgroundColor: '#121212' }} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <LinearGradient colors={['#1e1b4b', '#121212', '#121212']} className="flex-1 px-4 pt-16 pb-6" locations={[0, 0.3, 1]}>
        
        {/* Premium Header */}
        <View className="flex-row items-center justify-between mb-6 mt-2">
          <TouchableOpacity 
            onPress={() => setIsHistoryModalVisible(true)} 
            className="w-11 h-11 rounded-full bg-white/5 border border-white/10 items-center justify-center shadow-lg shadow-black/30"
          >
            <Ionicons name="time" size={20} color="#a8b0d3" />
          </TouchableOpacity>
          
          <View className="items-center">
            <Text className="text-white text-2xl font-bold tracking-widest uppercase opacity-90">Aurora</Text>
            <Text className="text-primary text-xs font-bold tracking-widest uppercase mt-1">Voice AI</Text>
          </View>

          <TouchableOpacity 
            onPress={() => {
              const newId = Date.now().toString();
              setCurrentChatId(newId);
              setMessages([]);
            }} 
            className="w-11 h-11 rounded-full bg-indigo-500/20 border border-indigo-500/30 items-center justify-center shadow-lg shadow-indigo-500/20"
          >
            <Ionicons name="create" size={20} color="#818cf8" />
          </TouchableOpacity>
        </View>

        {/* Chat Transcript */}
        <ScrollView 
          ref={scrollViewRef}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          className="flex-1 mb-2"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 ? (
            <View className="flex-1 justify-center items-center mt-20">
              {/* Aurora Symbol */}
              <View className="w-24 h-24 rounded-full items-center justify-center mb-8 shadow-2xl relative">
                <View className="absolute w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <LinearGradient colors={['#03DAC6', '#3b82f6']} className="w-20 h-20 rounded-full items-center justify-center shadow-lg">
                  <Ionicons name="sparkles" size={32} color="#FFF" />
                </LinearGradient>
              </View>

              {/* Greeting */}
              <Text className="text-white text-3xl font-bold mb-3 tracking-wide">Hello, {userProfile?.name || 'there'}</Text>
              <Text className="text-textSecondary text-base mb-12 text-center px-8 leading-relaxed">
                I'm Aurora, your personal health coach. How can I support your wellness today?
              </Text>

              {/* Suggested Searches */}
              <View className="w-full flex-row flex-wrap justify-between px-4" style={{ gap: 12 }}>
                {[
                  { text: "Log 8 hours of sleep", icon: "moon" },
                  { text: "Log 500ml of water", icon: "water" },
                  { text: "Analyze my meals", icon: "nutrition" },
                  { text: "Start a workout", icon: "fitness" }
                ].map((suggestion, idx) => (
                  <TouchableOpacity 
                    key={idx}
                    onPress={() => handleSendSuggested(suggestion.text)}
                    className="w-[48%] bg-surface/80 border border-white/5 py-4 px-3 rounded-2xl flex-row items-center justify-center active:bg-white/10 shadow-sm"
                  >
                    <Ionicons name={suggestion.icon as any} size={18} color="#A0A0A0" style={{ marginRight: 6 }} />
                    <Text className="text-white text-xs font-medium text-center" numberOfLines={2}>{suggestion.text}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            messages.map((msg) => (
              <View key={msg.id} className={`flex-row w-full mb-6 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                
                {/* Selection Circle */}
                {isSelectionMode && (
                  <TouchableOpacity 
                    onPress={() => {
                      const newSet = new Set(selectedMessageIds);
                      if (newSet.has(msg.id)) newSet.delete(msg.id);
                      else newSet.add(msg.id);
                      setSelectedMessageIds(newSet);
                    }}
                    style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: selectedMessageIds.has(msg.id) ? '#3b82f6' : '#555', backgroundColor: selectedMessageIds.has(msg.id) ? '#3b82f6' : 'transparent', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginRight: msg.sender === 'user' ? 12 : 8, marginLeft: msg.sender === 'user' ? 0 : 4 }}
                  >
                    {selectedMessageIds.has(msg.id) && <Ionicons name="checkmark" size={16} color="white" />}
                  </TouchableOpacity>
                )}

                <TouchableOpacity 
                  activeOpacity={0.8}
                  onPress={() => {
                    if (isSelectionMode) {
                      const newSet = new Set(selectedMessageIds);
                      if (newSet.has(msg.id)) newSet.delete(msg.id);
                      else newSet.add(msg.id);
                      setSelectedMessageIds(newSet);
                    }
                  }}
                  onLongPress={() => {
                    if (!isSelectionMode) {
                      setSelectedMessage(msg);
                      setIsMessageOptionsVisible(true);
                    }
                  }}
                  className={`max-w-[80%] ${msg.sender === 'user' ? '' : 'flex-row'}`}
                >
                
                {msg.sender === 'ai' && (
                  <View className="w-8 h-8 rounded-full bg-primary/20 items-center justify-center mr-3 border border-primary/30 mt-1">
                    <Ionicons name="sparkles" size={14} color="#03DAC6" />
                  </View>
                )}

                <View className={`p-4 rounded-3xl ${msg.sender === 'user' ? 'bg-primary rounded-tr-sm shadow-lg' : 'bg-[#2A2A2A] rounded-tl-sm border border-white/5 shadow-md'} ${isSelectionMode && selectedMessageIds.has(msg.id) ? 'opacity-70' : ''}`}>
                  {msg.attachments && msg.attachments.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
                      {msg.attachments.map((att, index) => (
                        <View key={index} style={{ marginRight: 8, marginBottom: 8 }}>
                          {att.type === 'image' ? (
                            <Image source={{ uri: att.uri }} style={{ width: 128, height: 128, borderRadius: 8 }} />
                          ) : (
                            <View style={{ width: 128, height: 80, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.2)', alignItems: 'center', justifyContent: 'center', padding: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
                              <Ionicons name="document-text" size={24} color="#A0A0A0" />
                              <Text style={{ fontSize: 12, color: 'white', marginTop: 4, textAlign: 'center' }} numberOfLines={1}>{att.name}</Text>
                            </View>
                          )}
                        </View>
                      ))}
                    </View>
                  )}
                  {msg.text ? <Text className={`text-base leading-relaxed ${msg.sender === 'user' ? 'text-background font-bold' : 'text-gray-200'}`}>{msg.text}</Text> : null}
                </View>

                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>

        {/* Bottom Area */}
        {isSelectionMode ? (
          <LinearGradient 
            colors={['rgba(30,30,30,0.95)', 'rgba(20,20,20,0.95)']}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderRadius: 20, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}
          >
            <Text style={{ color: 'white', fontSize: 16, fontWeight: '600' }}>{selectedMessageIds.size} Selected</Text>
            <View style={{ flexDirection: 'row' }}>
              <TouchableOpacity 
                onPress={() => {
                  setIsSelectionMode(false);
                  setSelectedMessageIds(new Set());
                }}
                style={{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', marginRight: 12 }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => {
                  if (selectedMessageIds.size > 0) {
                    setMessages(prev => prev.filter(m => !selectedMessageIds.has(m.id)));
                  }
                  setIsSelectionMode(false);
                  setSelectedMessageIds(new Set());
                }}
                style={{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#ef4444' }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        ) : (
          <View className="items-center mt-2">
            
            {/* Attachment Preview Area */}
          {attachments.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: '100%', marginBottom: 12, paddingLeft: 8 }}>
              {attachments.map((att, index) => (
                <View key={index} style={{ marginRight: 12, position: 'relative', marginTop: 8 }}>
                  {att.type === 'image' ? (
                    <Image source={{ uri: att.uri }} style={{ width: 64, height: 64, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }} />
                  ) : (
                    <View style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: '#2A2A2A', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', padding: 4 }}>
                      <Ionicons name="document-text" size={24} color="#A0A0A0" />
                      <Text style={{ fontSize: 12, color: '#9ca3af', marginTop: 4, textAlign: 'center' }} numberOfLines={1}>{att.name}</Text>
                    </View>
                  )}
                  <TouchableOpacity 
                    onPress={() => removeAttachment(index)}
                    style={{ position: 'absolute', top: -8, right: -8, backgroundColor: '#ef4444', borderRadius: 9999, width: 24, height: 24, alignItems: 'center', justifyContent: 'center', zIndex: 10 }}
                  >
                    <Ionicons name="close" size={16} color="white" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          {/* Input Area (Glossy Premium Style) */}
          <LinearGradient 
            colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 30,
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderWidth: 1,
              borderTopColor: 'rgba(255,255,255,0.2)',
              borderLeftColor: 'rgba(255,255,255,0.1)',
              borderRightColor: 'rgba(255,255,255,0.05)',
              borderBottomColor: 'rgba(255,255,255,0.01)',
              width: '100%',
              marginBottom: 8,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.5,
              shadowRadius: 12,
              elevation: 5
            }}
          >
            
            <TextInput
              className="flex-1 text-white text-base py-0 min-h-[40px]"
              placeholder="Message Aurora..."
              placeholderTextColor="#A0A0A0"
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={handleSendText}
            />

            <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 8 }}>
              {!inputText.trim() && attachments.length === 0 ? (
                <>
                  <TouchableOpacity onPress={handleCameraPress} style={{ padding: 4, marginHorizontal: 4 }}>
                    <Ionicons name="camera-outline" size={22} color="#A0A0A0" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleDocumentPress} style={{ padding: 4, marginLeft: 4, marginRight: 8 }}>
                    <Ionicons name="folder-outline" size={22} color="#A0A0A0" />
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    onPress={handleOrbPress}
                    style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#3b82f6', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, backgroundColor: isRecordingStatus ? '#ef4444' : '#3b82f6' }}
                  >
                    <DancingLines isAnimating={isRecordingStatus} isProcessing={isProcessing} />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity 
                  onPress={handleSendText}
                  disabled={isProcessing}
                  style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#fff', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}
                >
                  <Ionicons name="arrow-up" size={22} color="#000" />
                </TouchableOpacity>
              )}
            </View>
          </LinearGradient>
          
        </View>
        )}

      </LinearGradient>

      {/* Premium Camera Modal */}
      <Modal visible={isCameraModalVisible} transparent={true} animationType="fade" onRequestClose={() => setIsCameraModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsCameraModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 24, textAlign: 'center' }}>Attach Photo</Text>
            
            <TouchableOpacity 
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', padding: 16, borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}
              onPress={async () => {
                setIsCameraModalVisible(false);
                try {
                  const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
                  if (permissionResult.granted === false) {
                    Alert.alert("Permission required", "You've refused to allow this app to access your camera!");
                    return;
                  }
                  const result = await ImagePicker.launchCameraAsync({ quality: 0.2 });
                  if (!result.canceled && result.assets && result.assets.length > 0) {
                    setAttachments(prev => [...prev, { uri: result.assets[0].uri, type: 'image' }]);
                  }
                } catch (err: any) { Alert.alert("Camera Error", err.message || "Something went wrong"); }
              }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(59, 130, 246, 0.2)', alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
                <Ionicons name="camera" size={22} color="#3b82f6" />
              </View>
              <Text style={{ color: 'white', fontSize: 17, fontWeight: '600' }}>Take Photo</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', padding: 16, borderRadius: 16, marginBottom: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}
              onPress={async () => {
                setIsCameraModalVisible(false);
                try {
                  const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
                  if (permissionResult.granted === false) {
                    Alert.alert("Permission required", "You've refused to allow this app to access your photos!");
                    return;
                  }
                  const result = await ImagePicker.launchImageLibraryAsync({ 
                    mediaTypes: ImagePicker.MediaTypeOptions.Images, 
                    allowsMultipleSelection: true, 
                    quality: 0.2 
                  });
                  if (!result.canceled && result.assets && result.assets.length > 0) {
                    const newAttachments = result.assets.map((asset: any) => ({ uri: asset.uri, type: 'image' as const }));
                    setAttachments(prev => [...prev, ...newAttachments]);
                  }
                } catch (err: any) { Alert.alert("Gallery Error", err.message || "Something went wrong"); }
              }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(139, 92, 246, 0.2)', alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
                <Ionicons name="images" size={22} color="#8b5cf6" />
              </View>
              <Text style={{ color: 'white', fontSize: 17, fontWeight: '600' }}>Choose from Library</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={{ alignItems: 'center', paddingVertical: 16 }}
              onPress={() => setIsCameraModalVisible(false)}
            >
              <Text style={{ color: '#ef4444', fontSize: 17, fontWeight: 'bold' }}>Cancel</Text>
            </TouchableOpacity>

          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Message Options Modal */}
      <Modal visible={isMessageOptionsVisible} transparent={true} animationType="fade" onRequestClose={() => setIsMessageOptionsVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setIsMessageOptionsVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#1E1E1E', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 }}>
            <View style={{ width: 40, height: 4, backgroundColor: '#404040', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold', marginBottom: 24, textAlign: 'center' }}>Message Options</Text>
            
            <TouchableOpacity 
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ef444420', padding: 16, borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: '#ef444450' }}
              onPress={() => {
                if (selectedMessage) {
                  setMessages(prev => prev.filter(m => m.id !== selectedMessage.id));
                }
                setIsMessageOptionsVisible(false);
              }}
            >
              <Ionicons name="trash-outline" size={22} color="#ef4444" style={{ marginRight: 16 }} />
              <Text style={{ color: '#ef4444', fontSize: 17, fontWeight: '600' }}>Delete Message</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#3b82f620', padding: 16, borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: '#3b82f650' }}
              onPress={() => {
                setIsMessageOptionsVisible(false);
                setIsSelectionMode(true);
                if (selectedMessage) {
                  setSelectedMessageIds(new Set([selectedMessage.id]));
                }
              }}
            >
              <Ionicons name="checkbox-outline" size={22} color="#3b82f6" style={{ marginRight: 16 }} />
              <Text style={{ color: '#3b82f6', fontSize: 17, fontWeight: '600' }}>Select Multiple</Text>
            </TouchableOpacity>

            <TouchableOpacity style={{ alignItems: 'center', paddingVertical: 16 }} onPress={() => setIsMessageOptionsVisible(false)}>
              <Text style={{ color: '#A0A0A0', fontSize: 17, fontWeight: 'bold' }}>Cancel</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Premium History Modal */}
      <Modal visible={isHistoryModalVisible} transparent={true} animationType="slide" onRequestClose={() => setIsHistoryModalVisible(false)}>
        <TouchableOpacity 
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }} 
          activeOpacity={1} 
          onPress={() => setIsHistoryModalVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} className="w-full">
            <LinearGradient
              colors={['#1e1b4b', '#121212']}
              className="w-full rounded-t-[40px] px-6 pt-4 pb-10 border-t border-white/10 shadow-2xl shadow-black"
              locations={[0, 0.4]}
            >
              {/* Drag Handle */}
              <View className="w-12 h-1.5 bg-white/20 rounded-full self-center mb-6" />
              
              <Text className="text-white text-2xl font-bold mb-6 text-center tracking-wide">Chat History</Text>
              
              <ScrollView className="max-h-[60vh] mb-4" showsVerticalScrollIndicator={false}>
                {chatSessions.length === 0 ? (
                  <View className="items-center justify-center py-10">
                    <View className="w-16 h-16 rounded-full bg-white/5 items-center justify-center mb-4 border border-white/10">
                      <Ionicons name="chatbubbles-outline" size={32} color="#a8b0d3" />
                    </View>
                    <Text className="text-gray-400 font-medium">No saved chats yet.</Text>
                  </View>
                ) : (
                  chatSessions.map((session) => {
                    const isSelected = session.id === currentChatId;
                    return (
                      <View key={session.id} className="flex-row items-center mb-3">
                        <TouchableOpacity 
                          className={`flex-1 flex-row items-center p-4 rounded-2xl border ${isSelected ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-white/5 border-white/10'}`}
                          onPress={() => {
                            skipNextSaveRef.current = true;
                            setMessages(session.messages);
                            setCurrentChatId(session.id);
                            setIsHistoryModalVisible(false);
                          }}
                        >
                          <View className={`w-10 h-10 rounded-full items-center justify-center mr-4 ${isSelected ? 'bg-indigo-500/20' : 'bg-white/10'}`}>
                            <Ionicons name="chatbubble" size={18} color={isSelected ? '#818cf8' : '#a8b0d3'} />
                          </View>
                          <View className="flex-1 pr-2">
                            <Text className={`font-bold mb-1 ${isSelected ? 'text-indigo-300' : 'text-white'}`}>
                              {new Date(session.timestamp).toLocaleDateString()} • {new Date(session.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </Text>
                            <Text className="text-gray-400 text-xs" numberOfLines={1}>
                              {session.messages.length > 0 ? session.messages[0].text : "New Chat"}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                          onPress={() => setSessionToDelete(session.id)}
                          className="w-[60px] h-full ml-2 bg-red-500/10 rounded-2xl border border-red-500/20 items-center justify-center"
                        >
                          <Ionicons name="trash" size={20} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    );
                  })
                )}
              </ScrollView>

              <TouchableOpacity 
                className="w-full bg-white/10 rounded-full py-4 items-center border border-white/10"
                onPress={() => setIsHistoryModalVisible(false)}
              >
                <Text className="text-white font-bold text-lg tracking-wide">Close</Text>
              </TouchableOpacity>
            </LinearGradient>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Premium Delete Confirmation Modal */}
      <Modal visible={sessionToDelete !== null} transparent={true} animationType="fade" onRequestClose={() => setSessionToDelete(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: '#1E1E1E', borderRadius: 28, padding: 32, width: '100%', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
            
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#ef444420', alignItems: 'center', justifyContent: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#ef444450' }}>
              <Ionicons name="warning" size={32} color="#ef4444" />
            </View>
            
            <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' }}>Delete Chat?</Text>
            <Text style={{ color: '#A0A0A0', fontSize: 15, textAlign: 'center', marginBottom: 32, lineHeight: 22 }}>
              Are you sure you want to delete this conversation? This action cannot be undone.
            </Text>
            
            <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-between' }}>
              <TouchableOpacity 
                style={{ flex: 1, backgroundColor: '#2A2A2A', paddingVertical: 16, borderRadius: 16, marginRight: 8, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}
                onPress={() => setSessionToDelete(null)}
              >
                <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={{ flex: 1, backgroundColor: '#ef4444', paddingVertical: 16, borderRadius: 16, marginLeft: 8, alignItems: 'center', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
                onPress={async () => {
                  if (sessionToDelete && userUid) {
                    try {
                      await deleteDoc(doc(db, 'users', userUid, 'chats', sessionToDelete));
                      // The onSnapshot listener will automatically update the chatSessions list
                      if (sessionToDelete === currentChatId) {
                        setMessages([]);
                        setCurrentChatId(Date.now().toString());
                      }
                    } catch (error) {
                      console.error("Failed to delete chat from Firestore:", error);
                    }
                  }
                  setSessionToDelete(null);
                }}
              >
                <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold' }}>Delete</Text>
              </TouchableOpacity>
            </View>
            
          </View>
        </View>
      </Modal>

    </KeyboardAvoidingView>
  );
}

