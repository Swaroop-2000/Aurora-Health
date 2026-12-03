import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Modal } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from '../../firebaseConfig';
import { useGlobalHealth } from '../../context/GlobalContext';
import { Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';

WebBrowser.maybeCompleteAuthSession();

export default function SignupScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [customAlert, setCustomAlert] = useState<{visible: boolean, title: string, message: string, icon: any, color: string}>({
    visible: false, title: '', message: '', icon: 'alert-circle', color: '#03DAC6'
  });
  const { migrateDataToNewAccount } = useGlobalHealth();

  const showAlert = (title: string, message: string, icon: any, color: string) => {
    setCustomAlert({ visible: true, title, message, icon, color });
  };
  const closeAlert = () => setCustomAlert(prev => ({ ...prev, visible: false }));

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
          await migrateDataToNewAccount(userCredential.user.uid);
          router.replace('/(tabs)/dashboard');
        })
        .catch((error) => {
          Alert.alert('Google Auth Error', error.message);
          setIsLoading(false);
        });
    }
  }, [response]);

  const handleSignup = async () => {
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await migrateDataToNewAccount(userCredential.user.uid);
      router.replace('/(tabs)/dashboard');
    } catch (error: any) {
      Alert.alert('Signup Error', error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuth = (provider: string) => {
    showAlert('Coming Soon', `${provider} Sign Up will be available in a future update!`, 'time-outline', '#8b5cf6');
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-background">
      <LinearGradient colors={['#1e1b4b', '#121212']} locations={[0, 0.4]} style={{ flex: 1 }}>
        <ScrollView className="flex-1 px-6 pt-16" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} className="w-10 h-10 bg-white/10 rounded-full items-center justify-center mb-8">
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </TouchableOpacity>

          <Text className="text-white text-4xl font-bold mb-3 tracking-wide">Create Account</Text>
          <Text className="text-textSecondary text-lg mb-10 leading-relaxed">
            Securely save your personalized insights and health data to access them anywhere.
          </Text>
          
          <View className="mb-6" style={{ gap: 16 }}>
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

            <View className="flex-row items-center bg-surface border border-white/5 rounded-2xl px-4 h-16">
              <Ionicons name="shield-checkmark-outline" size={20} color="#9ca3af" className="mr-3" />
              <TextInput 
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Confirm password" 
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                placeholderTextColor="#666666" 
                className="flex-1 text-white text-lg ml-3" 
              />
              <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} className="p-2">
                <Ionicons name={showConfirmPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#9ca3af" />
              </TouchableOpacity>
            </View>
          </View>
          
          <TouchableOpacity 
            className="bg-primary py-5 rounded-2xl items-center mb-6 shadow-lg"
            onPress={handleSignup}
            disabled={isLoading}
          >
            <Text className="text-background font-bold text-lg tracking-wide">{isLoading ? 'Creating Account...' : 'Sign Up'}</Text>
          </TouchableOpacity>

          <View className="flex-row items-center mb-6">
            <View className="flex-1 h-[1px] bg-white/10" />
            <Text className="text-textMuted px-4 text-xs font-semibold uppercase tracking-widest">Or continue with</Text>
            <View className="flex-1 h-[1px] bg-white/10" />
          </View>

          <View className="flex-row justify-between mb-8" style={{ gap: 16 }}>
            <TouchableOpacity className="flex-1 bg-surface border border-white/5 h-14 rounded-2xl flex-row items-center justify-center"
              onPress={() => handleOAuth('Apple')}>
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

          <Text className="text-textMuted text-xs text-center leading-relaxed mb-6 px-4">
            By creating an account, you agree to our <Text className="text-primary">Terms of Service</Text> and <Text className="text-primary">Privacy Policy</Text>.
          </Text>

          <View className="flex-row justify-center pb-10">
            <Text className="text-textSecondary text-base">Already have an account? </Text>
            <TouchableOpacity onPress={() => router.replace('/auth/login')}>
              <Text className="text-primary font-bold text-base">Log in</Text>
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
