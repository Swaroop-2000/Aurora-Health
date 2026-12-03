import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInRight, FadeOutLeft, ZoomIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const ONBOARDING_STEPS = [
  { 
    title: "Meet Aurora", 
    subtitle: "Your personal AI health companion designed to help you understand yourself better.",
    icon: "sparkles",
    color: "#03DAC6",
    gradient: ['rgba(187,134,252,0.2)', 'rgba(187,134,252,0.05)']
  },
  { 
    title: "Track Everything", 
    subtitle: "Seamlessly log your hydration, sleep, habits, and nutrition all in one beautiful place.",
    icon: "analytics",
    color: "#03DAC6",
    gradient: ['rgba(3,218,198,0.2)', 'rgba(3,218,198,0.05)']
  },
  { 
    title: "Daily Insights", 
    subtitle: "Receive highly personalized, actionable insights based on your unique biometric data.",
    icon: "bulb",
    color: "#FFB86C",
    gradient: ['rgba(255,184,108,0.2)', 'rgba(255,184,108,0.05)']
  },
  { 
    title: "Build Routines", 
    subtitle: "Develop healthier, long-lasting routines through daily consistency and smart reminders.",
    icon: "calendar",
    color: "#FF7597",
    gradient: ['rgba(255,117,151,0.2)', 'rgba(255,117,151,0.05)']
  },
  { 
    title: "Learn & Grow", 
    subtitle: "Unlock your true potential and learn more about your mind and body every single day.",
    icon: "leaf",
    color: "#8BE9FD",
    gradient: ['rgba(139,233,253,0.2)', 'rgba(139,233,253,0.05)']
  },
];

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const router = useRouter();

  const handleNext = () => {
    if (step < ONBOARDING_STEPS.length - 1) {
      setStep(step + 1);
    } else {
      router.push('/onboarding/details');
    }
  };

  const currentStep = ONBOARDING_STEPS[step];

  return (
    <View style={{ flex: 1, backgroundColor: '#121212' }}>
      
      {/* Dynamic Glossy Background specific to current step */}
      <LinearGradient 
        colors={currentStep.gradient as [string, string]} 
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '60%' }}
      />
      
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingTop: 40 }}>
        
        {/* Animated Icon and Text wrapper (Changes on step update) */}
        <Animated.View 
          key={step} 
          entering={FadeInRight.duration(400).springify()} 
          exiting={FadeOutLeft.duration(300)}
          style={{ width: '100%', alignItems: 'center' }}
        >
          {/* Glossy Icon Container */}
          <Animated.View 
            entering={ZoomIn.delay(100).springify()}
            style={{ 
              width: 140, 
              height: 140, 
              borderRadius: 70, 
              backgroundColor: 'rgba(255,255,255,0.03)',
              alignItems: 'center', 
              justifyContent: 'center',
              marginBottom: 40,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.1)',
              shadowColor: currentStep.color,
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.4,
              shadowRadius: 30,
              elevation: 15
            }}
          >
            <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: currentStep.color + '20', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={currentStep.icon as any} size={48} color={currentStep.color} />
            </View>
          </Animated.View>

          {/* Text Content */}
          <Text style={{ color: 'white', fontSize: 32, fontWeight: 'bold', marginBottom: 16, textAlign: 'center', letterSpacing: 0.5 }}>
            {currentStep.title}
          </Text>
          <Text style={{ color: '#A0A0A0', fontSize: 16, textAlign: 'center', lineHeight: 24, paddingHorizontal: 16 }}>
            {currentStep.subtitle}
          </Text>
        </Animated.View>

      </View>

      {/* Bottom Controls */}
      <View style={{ width: '100%', paddingHorizontal: 32, paddingBottom: 60, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        
        {/* Pagination Dots */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {ONBOARDING_STEPS.map((_, idx) => (
            <Animated.View 
              key={idx} 
              style={{ 
                height: 8, 
                width: step === idx ? 24 : 8, 
                borderRadius: 4, 
                marginHorizontal: 4, 
                backgroundColor: step === idx ? currentStep.color : 'rgba(255,255,255,0.2)',
              }} 
            />
          ))}
        </View>

        {/* Premium Next Button */}
        <TouchableOpacity 
          onPress={handleNext} 
          style={{ 
            backgroundColor: 'white', 
            paddingHorizontal: 32, 
            paddingVertical: 16, 
            borderRadius: 30,
            shadowColor: '#FFF',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 10,
            elevation: 8
          }}
        >
          <Text style={{ color: '#121212', fontWeight: 'bold', fontSize: 16 }}>
            {step === ONBOARDING_STEPS.length - 1 ? "Let's Go" : "Next"}
          </Text>
        </TouchableOpacity>

      </View>
    </View>
  );
}

