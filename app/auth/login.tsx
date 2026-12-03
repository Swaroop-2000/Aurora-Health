import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert, Modal } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithCredential, sendPasswordResetEmail } from 'firebase/auth';
import { auth, db } from '../../firebaseConfig';
import { useGlobalHealth } from '../../context/GlobalContext';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { doc, deleteDoc, getDoc } from 'firebase/firestore';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [customAlert, setCustomAlert] = useState<{visible: boolean, title: string, message: string, icon: any, color: string}>({
    visible: false, title: '', message: '', icon: 'alert-circle', color: '#03DAC6'
  });
  const { hasLocalData, mergeDataWithAccount } = useGlobalHealth();

  const showAlert = (title: string, message: string, icon: any, color: string) => {
    setCustomAlert({ visible: true, title, message, icon, color });
  };
  const closeAlert = () => setCustomAlert(prev => ({ ...prev, visible: false }));

  const handlePostLogin = async (uid: string, forceDashboard: boolean = false) => {
    const userDocRef = doc(db, 'users', uid);
    const userDocSnap = await getDoc(userDocRef);
    
    // Check if the user document exists and has a profile
    const isFirstTimeUser = !userDocSnap.exists() || (!userDocSnap.data()?.profile && !userDocSnap.data()?.userProfile);

    const routeUser = () => {
      if (!forceDashboard && isFirstTimeUser) {
        router.replace('/onboarding');
      } else {
        router.replace('/(tabs)/dashboard');
      }
    };

    const hasData = await hasLocalData();
    if (hasData) {
      Alert.alert(
        "Local Data Found",
        "We found unsaved health data on this device. Would you like to merge it into your cloud account, or discard it?",
        [
          {
            text: "Discard",
            style: "destructive",
            onPress: async () => {
              setIsLoading(true);
              try {
                await deleteDoc(doc(db, 'users', 'defaultUser'));
              } catch (e) {}
              setIsLoading(false);
              routeUser();
            }
          },
          {
            text: "Merge",
            style: "default",
            onPress: async () => {
              setIsLoading(true);
              await mergeDataWithAccount(uid);
              setIsLoading(false);
              routeUser();
            }
          }
        ]
      );
    } else {
      routeUser();
    }
  };

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: '674297555728-10ru0jarkte1h5co03os1vcarpq3sjq0.apps.googleusercontent.com',
  });

  React.useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      setIsLoading(true);
      signInWithCredential(auth, credential)
        .then(async (userCredential) => {
          await handlePostLogin(userCredential.user.uid);
        })
        .catch((error) => {
          Alert.alert('Google Auth Error', error.message);
          setIsLoading(false);
        });
    }
  }, [response]);

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await handlePostLogin(userCredential.user.uid, true); // Force dashboard for email login
    } catch (error: any) {
      showAlert('Login Error', error.message, 'alert-circle-outline', '#ef4444');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      showAlert('Email Required', 'Please type your email address in the box above first.', 'mail-outline', '#f97316');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      showAlert('Reset Link Sent!', `A secure password reset link has been sent to ${email}`, 'checkmark-circle-outline', '#10b981');
    } catch (error: any) {
      showAlert('Error', error.message, 'alert-circle-outline', '#ef4444');
    }
  };

  const handleOAuth = (provider: string) => {
    showAlert('Coming Soon', `${provider} Log In will be available in a future update!`, 'time-outline', '#8b5cf6');
  };

  

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-background">
      <LinearGradient colors={['#1e1b4b', '#121212']} locations={[0, 0.4]} style={{ flex: 1 }}>
        <ScrollView className="flex-1 px-6 pt-16" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} className="w-10 h-10 bg-white/10 rounded-full items-center justify-center mb-8">
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </TouchableOpacity>

          <Text className="text-white text-4xl font-bold mb-3 tracking-wide">Welcome Back</Text>
          <Text className="text-textSecondary text-lg mb-10 leading-relaxed">
            Log in to access your dashboard, insights, and daily health progress.
          </Text>
          
          <View className="mb-4" style={{ gap: 16 }}>
            <View className="flex-row items-center bg-surface border border-white/5 rounded-2xl px-4 h-16">
              <Ionicons name="mail-outline" size={20} color="#9ca3af" className="mr-3" />
              <TextInput 
                value={email}
                onChangeText={setEmail}
                placeholder="Email address" 
                placeholderTextColor="#666666" 
                keyboardType="email-address"
                autoCapitalize="none"
                className="flex-1 text-white text-lg ml-3" 
              />
            </View>
            
            <View className="flex-row items-center bg-surface border border-white/5 rounded-2xl px-4 h-16">
              <Ionicons name="lock-closed-outline" size={20} color="#9ca3af" className="mr-3" />
              <TextInput 
                value={password}
                onChangeText={setPassword}
                placeholder="Password" 
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                placeholderTextColor="#666666" 
                className="flex-1 text-white text-lg ml-3" 
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="p-2">
                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#9ca3af" />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity className="self-end mb-8" onPress={handleForgotPassword}>
            <Text className="text-primary font-semibold text-sm">Forgot Password?</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            className="bg-primary py-5 rounded-2xl items-center mb-8 shadow-lg"
            onPress={handleLogin}
            disabled={isLoading}
          >
            <Text className="text-background font-bold text-lg tracking-wide">{isLoading ? 'Logging In...' : 'Log In'}</Text>
          </TouchableOpacity>

          <View className="flex-row items-center mb-8">
            <View className="flex-1 h-[1px] bg-white/10" />
            <Text className="text-textMuted px-4 text-xs font-semibold uppercase tracking-widest">Or log in with</Text>
            <View className="flex-1 h-[1px] bg-white/10" />
          </View>

          <View className="flex-row justify-between mb-10" style={{ gap: 16 }}>
            <TouchableOpacity 
              className="flex-1 bg-surface border border-white/5 h-14 rounded-2xl flex-row items-center justify-center"
              onPress={() => handleOAuth('Apple')}
            >
              <Ionicons name="logo-apple" size={20} color="#FFF" />
              <Text className="text-white font-semibold ml-2">Apple</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              className="flex-1 bg-surface border border-white/5 h-14 rounded-2xl flex-row items-center justify-center"
              onPress={() => promptAsync()}
            >
              <Ionicons name="logo-google" size={20} color="#FFF" />
              <Text className="text-white font-semibold ml-2">Google</Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row justify-center pb-10">
            <Text className="text-textSecondary text-base">Don't have an account? </Text>
            <TouchableOpacity onPress={() => router.replace('/onboarding')}>
              <Text className="text-primary font-bold text-base">Sign up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </LinearGradient>

      {/* Premium Alert Modal */}
      <Modal visible={customAlert.visible} transparent animationType="fade">
        <View className="flex-1 justify-center items-center bg-black/80 px-6">
          <View className="w-full bg-surface border border-white/10 rounded-3xl p-6 items-center shadow-2xl">
            <View className={`w-16 h-16 rounded-full items-center justify-center mb-4`} style={{ backgroundColor: `${customAlert.color}20`, borderWidth: 1, borderColor: `${customAlert.color}50` }}>
              <Ionicons name={customAlert.icon} size={32} color={customAlert.color} />
            </View>
            <Text className="text-white text-2xl font-bold text-center mb-3">{customAlert.title}</Text>
            <Text className="text-gray-400 text-center mb-8 text-base leading-relaxed">{customAlert.message}</Text>
            <TouchableOpacity 
              onPress={closeAlert}
              className="w-full py-4 rounded-xl items-center"
              style={{ backgroundColor: customAlert.color }}
            >
              <Text className="text-black font-bold text-lg">Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
