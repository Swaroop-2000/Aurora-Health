import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

export default function CalculatingScreen() {
  const [loadingText, setLoadingText] = useState('Analyzing your lifestyle...');

  useEffect(() => {
    const timer1 = setTimeout(() => setLoadingText('Tailoring health goals...'), 1500);
    const timer2 = setTimeout(() => setLoadingText('Generating insights...'), 3000);
    const timer3 = setTimeout(() => router.replace('/auth/signup'), 4500);
    
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, []);

  return (
    <View className="flex-1 bg-background">
      <LinearGradient colors={['#1e1b4b', '#121212']} locations={[0, 0.4]} style={{ flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#03DAC6" className="mb-8" />
        <Text className="text-white text-2xl font-bold tracking-wide mb-2 text-center">Personalizing Aurora</Text>
        <Text className="text-primary text-base font-medium text-center">{loadingText}</Text>
      </LinearGradient>
    </View>
  );
}

