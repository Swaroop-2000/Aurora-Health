import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Switch, ActivityIndicator, Modal, TextInput, KeyboardAvoidingView, Platform, Image, Animated } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';

WebBrowser.maybeCompleteAuthSession();

const FITBIT_CLIENT_ID = process.env.EXPO_PUBLIC_FITBIT_CLIENT_ID ?? '';
const FITBIT_CLIENT_SECRET = process.env.EXPO_PUBLIC_FITBIT_CLIENT_SECRET ?? '';

const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlobalHealth, UserProfile } from '../../context/GlobalContext';
import { auth } from '../../firebaseConfig';

export default function ProfileScreen() {
  const { 
    measurementSystem, setMeasurementSystem,
    notificationsEnabled, setNotificationsEnabled,
    privacyAnalytics, setPrivacyAnalytics,
    connectedDevices, toggleFitbit,
    healthMemories, generateHealthMemories, isGeneratingMemories,
    userProfile, updateUserProfile
  } = useGlobalHealth();

  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editTab, setEditTab] = useState<'Personal' | 'Goals' | 'Preferences'>('Personal');
  const [newCustomGoal, setNewCustomGoal] = useState('');

  const authConfig = React.useMemo(() => ({
    clientId: FITBIT_CLIENT_ID,
    responseType: AuthSession.ResponseType.Code,
    usePKCE: false,
    scopes: [
      'https://www.googleapis.com/auth/fitness.activity.read',
      'https://www.googleapis.com/auth/fitness.sleep.read',
    ],
    redirectUri: AuthSession.makeRedirectUri(),
  }), []);

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    authConfig,
    discovery
  );

  useEffect(() => {
    if (response?.type === 'success') {
      const { code } = response.params;
      if (code) {
        setIsConnectingFitbit(true);
        AuthSession.exchangeCodeAsync({
          clientId: FITBIT_CLIENT_ID,
          clientSecret: FITBIT_CLIENT_SECRET,
          code,
          redirectUri: AuthSession.makeRedirectUri(),
        }, discovery)
        .then(tokenResponse => {
          if (tokenResponse.accessToken) {
            toggleFitbit(true, tokenResponse.accessToken);
          }
        })
        .catch(err => console.error("Code exchange failed:", err))
        .finally(() => setIsConnectingFitbit(false));
      }
    }
  }, [response]);
  
  const defaultProfile: UserProfile = {
    name: '', age: '', gender: '', height: '', weight: '', wakeUpTime: '', bedTime: '',
    activityLevel: '', dietaryPreference: '', occupationType: '', stressLevel: '', healthGoals: []
  };

  const [editForm, setEditForm] = useState<UserProfile>(defaultProfile);

  useEffect(() => {
    if (userProfile) {
      setEditForm({ ...defaultProfile, ...userProfile, healthGoals: userProfile.healthGoals || [] });
    }
  }, [userProfile]);

  const handleSaveProfile = () => {
    updateUserProfile(editForm);
    setIsEditModalVisible(false);
  };

  const openEditModal = (tab: 'Personal' | 'Goals' | 'Preferences') => {
    setEditTab(tab);
    if (userProfile) setEditForm({ ...defaultProfile, ...userProfile, healthGoals: userProfile.healthGoals || [] });
    setIsEditModalVisible(true);
  };

  const [isConnectingFitbit, setIsConnectingFitbit] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedDevices, setScannedDevices] = useState<{id: string, name: string}[]>([]);

  const handleToggleFitbit = async (val: boolean) => {
    if (val) {
      setIsScanning(true);
      setScannedDevices([]);
      setTimeout(() => {
        setScannedDevices([
          { id: '1', name: 'Fitbit Charge 5' },
          { id: '2', name: 'Apple Watch Series 8' },
          { id: '3', name: 'Garmin Forerunner' },
        ]);
      }, 2500); // 2.5s scanning animation
    } else {
      toggleFitbit(false);
    }
  };

  const onDeviceSelect = async (device: {id: string, name: string}) => {
    setIsScanning(false);
    if (device.name.includes('Fitbit')) {
      await promptAsync();
    } else {
      alert("Only Fitbit is supported in this demo.");
    }
  };

  return (
    <View className="flex-1 bg-background">
      <LinearGradient colors={['#1e1b4b', '#312e81', '#121212']} locations={[0, 0.3, 0.7]} style={{ flex: 1 }}>
        <View className="absolute w-full h-full bg-background/90" />
        
        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          {/* Header */}
          <Text className="text-white text-4xl font-bold mt-16 mb-8 tracking-wide">Profile</Text>
          
          {/* User Card */}
          <View className="bg-surface/80 p-6 rounded-3xl mb-10 border border-white/5 flex-row items-center shadow-2xl">
            <View className="w-20 h-20 bg-primary/20 rounded-full items-center justify-center mr-5 border-2 border-primary/50 relative">
              <Text className="text-primary text-3xl font-bold">{userProfile?.name ? userProfile.name.charAt(0).toUpperCase() : 'A'}</Text>
              <View className="absolute bottom-0 right-0 w-5 h-5 bg-green-500 rounded-full border-2 border-[#1E1E1E]" />
            </View>
            <View className="flex-1">
              <Text className="text-white text-2xl font-bold tracking-wide">{userProfile?.name?.split(' ')[0] || 'User'}</Text>
              <Text className="text-textSecondary text-sm mb-2">{auth.currentUser?.email || 'Guest User'}</Text>
              <View className="bg-primary/20 self-start px-3 py-1 rounded-full">
                <Text className="text-primary text-xs font-bold uppercase tracking-widest">Premium Member</Text>
              </View>
            </View>
          </View>

          {/* Aurora Insights / Memories */}
          <View className="flex-row items-center justify-between mb-4 mt-2">
            <Text className="text-textSecondary uppercase tracking-widest text-xs font-bold ml-2">Aurora Insights</Text>
            <TouchableOpacity onPress={generateHealthMemories} disabled={isGeneratingMemories}>
              <Text className={`text-xs font-bold uppercase tracking-widest mr-2 ${isGeneratingMemories ? 'text-textMuted' : 'text-primary'}`}>
                {isGeneratingMemories ? "Analyzing..." : "Refresh"}
              </Text>
            </TouchableOpacity>
          </View>
          
          <View className="bg-surface/60 rounded-3xl mb-10 border border-white/5 overflow-hidden p-5 shadow-lg">
            {isGeneratingMemories ? (
              <View key="generating" className="items-center py-6">
                <View className="w-16 h-16 rounded-full bg-primary/10 items-center justify-center mb-4 border border-primary/30 shadow-lg shadow-primary/30 relative overflow-hidden">
                  <View className="absolute top-0 left-0 right-0 h-1/2 bg-white/10" />
                  <ActivityIndicator size="large" color="#03DAC6" />
                </View>
                <Text className="text-white font-bold tracking-wide text-lg">Studying your patterns...</Text>
                <Text className="text-textSecondary mt-2">Discovering personalized insights</Text>
              </View>
            ) : healthMemories && healthMemories.length > 0 ? (
              <View key="memories">
                <View className="flex-row items-center mb-5">
                  <View className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center mr-3 border border-primary/30 shadow-md shadow-primary/20">
                    <Ionicons name="sparkles" size={18} color="#03DAC6" />
                  </View>
                  <Text className="text-white font-bold tracking-wide text-lg">Core Memories</Text>
                </View>
                {healthMemories.map((memory, index) => (
                  <View key={index} className="flex-row items-start mb-3 bg-white/5 p-4 rounded-2xl border border-white/10 relative overflow-hidden shadow-sm">
                    <View className="absolute inset-0 bg-white/5" />
                    <View className="absolute top-0 left-0 right-0 h-1/2 bg-white/5" />
                    <Ionicons name="bulb" size={20} color="#f97316" style={{ marginRight: 12, marginTop: 2 }} />
                    <Text className="text-gray-200 flex-1 leading-relaxed text-sm font-medium">{typeof memory === 'string' ? memory : JSON.stringify(memory)}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <View key="empty" className="items-center py-6">
                <View className="w-16 h-16 rounded-full bg-white/5 items-center justify-center mb-5 border border-white/10">
                  <Ionicons name="eye-off-outline" size={28} color="#666" />
                </View>
                <Text className="text-textSecondary text-center font-medium mb-6 px-4 leading-relaxed">
                  Aurora needs to study your data to form personalized observations about your habits.
                </Text>
                <TouchableOpacity onPress={generateHealthMemories} className="bg-primary/20 border border-primary/40 px-6 py-3 rounded-xl shadow-lg shadow-primary/20 relative overflow-hidden">
                  <View className="absolute top-0 left-0 right-0 h-1/2 bg-white/10" />
                  <Text className="text-primary font-bold tracking-wide">Analyze My Patterns</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Profile Details */}
          <Text className="text-textSecondary uppercase tracking-widest text-xs font-bold mb-4 ml-2">Personal & Goals</Text>
          
          <View className="bg-surface/60 rounded-3xl mb-10 border border-white/5 overflow-hidden">
            <TouchableOpacity onPress={() => openEditModal('Personal')} className="p-5 border-b border-white/5 flex-row items-center active:bg-white/5">
              <View className="w-10 h-10 rounded-full bg-blue-500/20 items-center justify-center mr-4">
                <Ionicons name="person-outline" size={20} color="#60a5fa" />
              </View>
              <Text className="text-white text-lg flex-1 font-semibold">Personal Information</Text>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => openEditModal('Goals')} className="p-5 border-b border-white/5 flex-row items-center active:bg-white/5">
              <View className="w-10 h-10 rounded-full bg-green-500/20 items-center justify-center mr-4">
                <Ionicons name="flag-outline" size={20} color="#4ade80" />
              </View>
              <Text className="text-white text-lg flex-1 font-semibold">Health Goals</Text>
              <View className="bg-green-500/20 px-2 py-1 rounded-md mr-3">
                <Text className="text-green-400 text-xs font-bold">{editForm.healthGoals.length} Active</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => openEditModal('Preferences')} className="p-5 border-b border-white/5 flex-row items-center active:bg-white/5">
              <View className="w-10 h-10 rounded-full bg-purple-500/20 items-center justify-center mr-4">
                <Ionicons name="options-outline" size={20} color="#a855f7" />
              </View>
              <Text className="text-white text-lg flex-1 font-semibold">Preferences</Text>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/achievements')} className="p-5 flex-row items-center active:bg-white/5">
              <View className="w-10 h-10 rounded-full bg-yellow-500/20 items-center justify-center mr-4">
                <Ionicons name="trophy-outline" size={20} color="#fbbf24" />
              </View>
              <Text className="text-white text-lg flex-1 font-semibold">Achievements & Streaks</Text>
              <View className="bg-yellow-500/20 px-2 py-1 rounded-md mr-3">
                <Text className="text-yellow-400 text-xs font-bold">New</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          {/* App Settings */}
          <Text className="text-textSecondary uppercase tracking-widest text-xs font-bold mb-4 ml-2">App Settings</Text>
          
          <View className="bg-surface/60 rounded-3xl mb-10 border border-white/5 overflow-hidden">
            
            {/* Units Toggle */}
            <View className="p-5 border-b border-white/5 flex-row items-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-10 h-10 rounded-full bg-orange-500/20 items-center justify-center mr-4">
                  <Ionicons name="speedometer-outline" size={20} color="#f97316" />
                </View>
                <View>
                  <Text className="text-white text-lg font-semibold">Measurement Units</Text>
                  <Text className="text-textMuted text-xs mt-1">{measurementSystem === 'Metric' ? 'Liters, Grams, Celsius' : 'Ounces, Lbs, Fahrenheit'}</Text>
                </View>
              </View>
              {/* Custom Segmented Control for Units */}
              <View className="flex-row bg-black/40 p-1 rounded-xl border border-white/5">
                <TouchableOpacity 
                  onPress={() => setMeasurementSystem('Metric')}
                  className={`px-3 py-1.5 rounded-lg ${measurementSystem === 'Metric' ? 'bg-surface shadow-sm' : ''}`}
                >
                  <Text className={`text-xs font-bold ${measurementSystem === 'Metric' ? 'text-white' : 'text-textMuted'}`}>Metric</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => setMeasurementSystem('Imperial')}
                  className={`px-3 py-1.5 rounded-lg ${measurementSystem === 'Imperial' ? 'bg-surface shadow-sm' : ''}`}
                >
                  <Text className={`text-xs font-bold ${measurementSystem === 'Imperial' ? 'text-white' : 'text-textMuted'}`}>Imperial</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Notifications */}
            <View className="p-5 border-b border-white/5 flex-row items-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-10 h-10 rounded-full bg-yellow-500/20 items-center justify-center mr-4">
                  <Ionicons name="notifications-outline" size={20} color="#eab308" />
                </View>
                <View>
                  <Text className="text-white text-lg font-semibold">Notifications</Text>
                  <Text className="text-textMuted text-xs mt-1">Daily insights & reminders</Text>
                </View>
              </View>
              <Switch 
                value={notificationsEnabled} 
                onValueChange={setNotificationsEnabled}
                trackColor={{ false: '#333', true: '#03DAC6' }}
                thumbColor="#FFF"
              />
            </View>

            {/* Privacy */}
            <View className="p-5 flex-row items-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-10 h-10 rounded-full bg-rose-500/20 items-center justify-center mr-4">
                  <Ionicons name="shield-checkmark-outline" size={20} color="#f43f5e" />
                </View>
                <View>
                  <Text className="text-white text-lg font-semibold">Privacy & Analytics</Text>
                  <Text className="text-textMuted text-xs mt-1">Share anonymized usage data</Text>
                </View>
              </View>
              <Switch 
                value={privacyAnalytics} 
                onValueChange={setPrivacyAnalytics}
                trackColor={{ false: '#333', true: '#f43f5e' }}
                thumbColor="#FFF"
              />
            </View>
          </View>

          {/* Connected Devices */}
          <Text className="text-textSecondary uppercase tracking-widest text-xs font-bold mb-4 ml-2">Connected Devices</Text>
          
          <View className="bg-surface/60 rounded-3xl mb-12 border border-white/5 overflow-hidden shadow-lg">
            {/* Fitbit */}
            <View className={`p-5 flex-row items-center justify-between ${connectedDevices.fitbit ? 'bg-cyan-500/5' : ''}`}>
              <View className="flex-row items-center flex-1">
                <View className={`w-12 h-12 rounded-2xl items-center justify-center mr-4 border overflow-hidden ${connectedDevices.fitbit ? 'border-cyan-500/30 bg-cyan-500/10 shadow-[0_0_10px_rgba(6,182,212,0.2)]' : 'border-white/10 bg-black/40'}`}>
                  <Image source={require('../../assets/images/fitbit.jpg')} style={{ width: 40, height: 40 }} resizeMode="contain" />
                </View>
                <View>
                  <Text className="text-white text-lg font-bold tracking-wide">Fitbit</Text>
                  {isConnectingFitbit ? (
                    <View className="flex-row items-center mt-1">
                      <ActivityIndicator size="small" color="#06b6d4" className="mr-2" />
                      <Text className="text-cyan-400 text-xs font-bold tracking-widest uppercase">Authenticating...</Text>
                    </View>
                  ) : (
                    <Text className={`text-xs mt-1 font-bold tracking-widest uppercase ${connectedDevices.fitbit ? 'text-cyan-400' : 'text-textMuted'}`}>
                      {connectedDevices.fitbit ? 'Connected' : 'Not Connected'}
                    </Text>
                  )}
                </View>
              </View>
              <Switch 
                value={connectedDevices.fitbit || isConnectingFitbit} 
                onValueChange={handleToggleFitbit}
                trackColor={{ false: '#333', true: '#06b6d4' }}
                thumbColor="#FFF"
                disabled={isConnectingFitbit}
              />
            </View>
          </View>

          {/* Logout */}
          <TouchableOpacity 
            className="bg-red-500/10 py-5 rounded-2xl items-center border border-red-500/20 mb-16 active:bg-red-500/20"
            onPress={async () => {
              try {
                await auth.signOut();
                router.replace('/');
              } catch (e) {
                console.error("Sign out error", e);
              }
            }}
          >
            <Text className="text-red-400 font-bold text-lg tracking-widest uppercase">Log Out</Text>
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>

      {/* Premium Edit Profile Modal */}
      <Modal visible={isEditModalVisible} transparent={true} animationType="slide" onRequestClose={() => setIsEditModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View className="flex-1 justify-end bg-black/80">
            <View className="bg-[#1a1a1a] border-t border-white/10 rounded-t-3xl h-[85%] w-full shadow-2xl">
              
              {/* Header */}
              <View className="flex-row items-center justify-between p-6 border-b border-white/10">
                <TouchableOpacity onPress={() => setIsEditModalVisible(false)} className="w-10 h-10 rounded-full bg-white/5 items-center justify-center">
                  <Ionicons name="close" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text className="text-white text-xl font-bold">Edit Profile</Text>
                <TouchableOpacity onPress={handleSaveProfile} className="bg-primary/20 px-4 py-2 rounded-full border border-primary/30">
                  <Text className="text-primary font-bold">Save</Text>
                </TouchableOpacity>
              </View>

              {/* Tabs */}
              <View className="flex-row border-b border-white/5">
                {['Personal', 'Goals', 'Preferences'].map((tab) => (
                  <TouchableOpacity 
                    key={tab} 
                    onPress={() => setEditTab(tab as any)}
                    className={`flex-1 py-4 items-center border-b-2 ${editTab === tab ? 'border-primary' : 'border-transparent'}`}
                  >
                    <Text className={`font-bold ${editTab === tab ? 'text-primary' : 'text-gray-500'}`}>{tab}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={false}>
                
                {editTab === 'Personal' && (
                  <View style={{ gap: 16, paddingBottom: 40 }}>
                    <View>
                      <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Full Name</Text>
                      <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                        <TextInput 
                          value={editForm.name} onChangeText={(t) => setEditForm({...editForm, name: t})}
                          className="text-white text-base" placeholder="Enter your name" placeholderTextColor="#666"
                        />
                      </View>
                    </View>
                    
                    <View className="flex-row justify-between" style={{ gap: 16 }}>
                      <View className="flex-1">
                        <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Age</Text>
                        <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                          <TextInput 
                            value={String(editForm.age || '')} onChangeText={(t) => setEditForm({...editForm, age: t})} keyboardType="numeric"
                            className="text-white text-base" placeholder="Age" placeholderTextColor="#666"
                          />
                        </View>
                      </View>
                      <View className="flex-1">
                        <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Gender</Text>
                        <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                          <TextInput 
                            value={editForm.gender} onChangeText={(t) => setEditForm({...editForm, gender: t})}
                            className="text-white text-base" placeholder="Gender" placeholderTextColor="#666"
                          />
                        </View>
                      </View>
                    </View>

                    <View className="flex-row justify-between" style={{ gap: 16 }}>
                      <View className="flex-1">
                        <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Height</Text>
                        <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                          <TextInput 
                            value={String(editForm.height || '')} onChangeText={(t) => setEditForm({...editForm, height: t})}
                            className="text-white text-base" placeholder="e.g. 180 cm" placeholderTextColor="#666"
                          />
                        </View>
                      </View>
                      <View className="flex-1">
                        <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Weight</Text>
                        <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                          <TextInput 
                            value={String(editForm.weight || '')} onChangeText={(t) => setEditForm({...editForm, weight: t})}
                            className="text-white text-base" placeholder="e.g. 75 kg" placeholderTextColor="#666"
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                )}

                {editTab === 'Goals' && (
                  <View style={{ paddingBottom: 40 }}>
                    <Text className="text-textSecondary text-sm mb-6 leading-relaxed">
                      Your current health goals. You can remove existing ones or add new custom goals.
                    </Text>
                    
                    <View className="flex-row flex-wrap mb-8" style={{ gap: 12 }}>
                      {editForm.healthGoals.length === 0 ? (
                        <Text className="text-gray-500 italic">No goals selected.</Text>
                      ) : (
                        editForm.healthGoals.map((goal, index) => (
                          <View key={index} className="flex-row items-center px-4 py-3 rounded-xl bg-primary/20 border border-primary/50">
                            <Text className="text-primary font-bold mr-3">{goal}</Text>
                            <TouchableOpacity onPress={() => {
                              setEditForm({...editForm, healthGoals: editForm.healthGoals.filter((_, i) => i !== index)});
                            }}>
                              <Ionicons name="close-circle" size={20} color="#06b6d4" />
                            </TouchableOpacity>
                          </View>
                        ))
                      )}
                    </View>

                    <Text className="text-white font-bold mb-3 text-base">Add Custom Goal</Text>
                    <View className="flex-row">
                      <View className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center mr-3">
                        <TextInput 
                          value={newCustomGoal} 
                          onChangeText={setNewCustomGoal}
                          className="text-white text-base" 
                          placeholder="e.g. Run a marathon" 
                          placeholderTextColor="#666"
                          onSubmitEditing={() => {
                            if (newCustomGoal.trim()) {
                              if (!editForm.healthGoals.includes(newCustomGoal.trim())) {
                                setEditForm({...editForm, healthGoals: [...editForm.healthGoals, newCustomGoal.trim()]});
                              }
                              setNewCustomGoal('');
                            }
                          }}
                        />
                      </View>
                      <TouchableOpacity 
                        className="bg-primary w-14 h-14 rounded-2xl items-center justify-center shadow-lg shadow-primary/30"
                        onPress={() => {
                          if (newCustomGoal.trim()) {
                            if (!editForm.healthGoals.includes(newCustomGoal.trim())) {
                              setEditForm({...editForm, healthGoals: [...editForm.healthGoals, newCustomGoal.trim()]});
                            }
                            setNewCustomGoal('');
                          }
                        }}
                      >
                        <Ionicons name="add" size={28} color="#000" />
                      </TouchableOpacity>
                    </View>

                  </View>
                )}

                {editTab === 'Preferences' && (
                  <View style={{ gap: 16, paddingBottom: 40 }}>
                    <View className="flex-row justify-between" style={{ gap: 16 }}>
                      <View className="flex-1">
                        <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Wake Time</Text>
                        <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                          <TextInput 
                            value={editForm.wakeUpTime} onChangeText={(t) => setEditForm({...editForm, wakeUpTime: t})}
                            className="text-white text-base" placeholder="07:00 AM" placeholderTextColor="#666"
                          />
                        </View>
                      </View>
                      <View className="flex-1">
                        <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Bed Time</Text>
                        <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                          <TextInput 
                            value={editForm.bedTime} onChangeText={(t) => setEditForm({...editForm, bedTime: t})}
                            className="text-white text-base" placeholder="10:30 PM" placeholderTextColor="#666"
                          />
                        </View>
                      </View>
                    </View>

                    <View>
                      <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Activity Level</Text>
                      <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                        <TextInput 
                          value={editForm.activityLevel} onChangeText={(t) => setEditForm({...editForm, activityLevel: t})}
                          className="text-white text-base" placeholder="e.g. Moderately Active" placeholderTextColor="#666"
                        />
                      </View>
                    </View>

                    <View>
                      <Text className="text-textSecondary text-xs font-bold uppercase mb-2 ml-1 tracking-widest">Dietary Preference</Text>
                      <View className="bg-white/5 border border-white/10 rounded-2xl px-4 h-14 justify-center">
                        <TextInput 
                          value={editForm.dietaryPreference} onChangeText={(t) => setEditForm({...editForm, dietaryPreference: t})}
                          className="text-white text-base" placeholder="e.g. Vegetarian, Keto, None" placeholderTextColor="#666"
                        />
                      </View>
                    </View>
                  </View>
                )}
                
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Scanning Modal */}
      <Modal visible={isScanning} transparent={true} animationType="fade" onRequestClose={() => { setIsScanning(false); toggleFitbit(false); }}>
        <View className="flex-1 bg-black/90 justify-center items-center p-6">
          <View className="bg-surface w-full max-w-sm rounded-3xl p-6 border border-white/10 items-center shadow-2xl">
            {scannedDevices.length === 0 ? (
              <>
                <View className="w-24 h-24 rounded-full bg-cyan-500/10 items-center justify-center mb-6 border-2 border-cyan-500/30">
                  <ActivityIndicator size="large" color="#06b6d4" />
                </View>
                <Text className="text-white text-2xl font-bold tracking-wide mb-2">Scanning...</Text>
                <Text className="text-textMuted text-center mb-6">Looking for nearby fitness devices and smartwatches</Text>
              </>
            ) : (
              <>
                <View className="w-16 h-16 rounded-full bg-green-500/10 items-center justify-center mb-6 border-2 border-green-500/30">
                  <Ionicons name="checkmark-circle" size={32} color="#4ade80" />
                </View>
                <Text className="text-white text-2xl font-bold tracking-wide mb-2">Devices Found</Text>
                <Text className="text-textMuted text-center mb-6">Select your device to connect to Aurora Health</Text>
                
                <View className="w-full space-y-3 mb-6">
                  {scannedDevices.map((device, index) => (
                    <TouchableOpacity 
                      key={device.id} 
                      onPress={() => onDeviceSelect(device)}
                      className="w-full bg-white/5 p-4 rounded-xl border border-white/10 flex-row items-center active:bg-white/10"
                    >
                      <View className={`w-10 h-10 rounded-full items-center justify-center mr-4 ${device.name.includes('Fitbit') ? 'bg-cyan-500/20' : 'bg-gray-500/20'}`}>
                        <Ionicons name={device.name.includes('Watch') ? 'watch' : 'fitness'} size={20} color={device.name.includes('Fitbit') ? '#06b6d4' : '#9ca3af'} />
                      </View>
                      <Text className="text-white text-lg font-semibold">{device.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            
            <TouchableOpacity 
              onPress={() => { setIsScanning(false); toggleFitbit(false); }}
              className="mt-2"
            >
              <Text className="text-textMuted font-bold uppercase tracking-widest text-sm">Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

