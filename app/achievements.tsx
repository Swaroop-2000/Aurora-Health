import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Dimensions, Image } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlobalHealth, Badge } from '../context/GlobalContext';

const { width } = Dimensions.get('window');

const getBadgeImage = (type: string) => {
  switch(type) {
    case 'hydration': return require('../assets/images/badge_water.jpg');
    case 'sleep': return require('../assets/images/badge_moon.jpg');
    case 'nutrition': return require('../assets/images/badge_apple.jpg');
    case 'habits': return require('../assets/images/badge_flame.jpg');
    default: return require('../assets/images/badge_water.jpg');
  }
};

export default function AchievementsScreen() {
  const router = useRouter();
  const { currentStreaks, achievements } = useGlobalHealth();

  const activeStreaks = [
    { title: 'Hydration', count: currentStreaks.hydration, icon: 'water', color: '#3b82f6', bg: '#3b82f620' },
    { title: 'Sleep', count: currentStreaks.sleep, icon: 'moon', color: '#6366f1', bg: '#6366f120' },
    { title: 'Nutrition', count: currentStreaks.nutrition, icon: 'nutrition', color: '#dc2626', bg: '#dc262620' },
    { title: 'Habits', count: currentStreaks.habits, icon: 'flame', color: '#eab308', bg: '#eab30820' },
  ];

  return (
    <View className="flex-1 bg-[#0a0a0a]">
      <Stack.Screen options={{ headerShown: false }} />
      
      <LinearGradient
        colors={['#1a1a2e', '#0a0a0a']}
        className="flex-1"
      >
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View className="flex-row items-center justify-between px-6 pt-16 pb-6">
            <TouchableOpacity 
              onPress={() => router.back()}
              className="w-12 h-12 rounded-full bg-white/5 items-center justify-center border border-white/10"
            >
              <Ionicons name="arrow-back" size={24} color="#FFF" />
            </TouchableOpacity>
            <View className="items-end">
              <Text className="text-white text-2xl font-black tracking-tight">Achievements</Text>
              <Text className="text-purple-400 font-bold text-xs uppercase tracking-widest mt-1">Streaks & Milestones</Text>
            </View>
          </View>

          {/* Active Streaks Section */}
          <View className="px-6 mb-8">
            <Text className="text-textSecondary uppercase tracking-widest text-xs font-bold mb-4 ml-2">Current Streaks</Text>
            <View className="flex-row flex-wrap justify-between">
              {activeStreaks.map((streak, idx) => (
                <View 
                  key={idx} 
                  className="bg-surface/80 p-5 rounded-3xl border border-white/5 shadow-lg shadow-black/30 mb-4 items-center"
                  style={{ width: (width - 60) / 2 }}
                >
                  <View 
                    className="w-14 h-14 rounded-full items-center justify-center mb-3"
                    style={{ backgroundColor: streak.bg }}
                  >
                    <Ionicons name={streak.icon as any} size={28} color={streak.color} />
                  </View>
                  <Text className="text-white text-3xl font-black tracking-tighter mb-1">
                    {streak.count}
                    <Text className="text-textSecondary text-sm font-bold"> days</Text>
                  </Text>
                  <Text className="text-textSecondary text-xs font-bold tracking-wide uppercase">{streak.title}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Badges Section */}
          <View className="px-6 pb-20">
            <Text className="text-textSecondary uppercase tracking-widest text-xs font-bold mb-4 ml-2">Milestone Badges</Text>
            <View className="bg-surface/60 rounded-3xl border border-white/5 p-4 flex-row flex-wrap justify-between">
              {achievements.map((badge: Badge) => {
                const isUnlocked = !!badge.unlockedAt;
                return (
                  <View 
                    key={badge.id}
                    className="items-center mb-6"
                    style={{ width: '30%' }}
                  >
                    <View 
                      className={`w-20 h-20 rounded-full items-center justify-center border-2 mb-2 shadow-xl overflow-hidden ${isUnlocked ? 'opacity-100' : 'opacity-40'}`}
                      style={{ 
                        borderColor: isUnlocked ? badge.color : '#333',
                        backgroundColor: isUnlocked ? `${badge.color}20` : '#1a1a1a',
                        shadowColor: badge.color
                      }}
                    >
                      {!isUnlocked && (
                        <View className="absolute z-10 w-full h-full bg-black/60 items-center justify-center">
                          <Ionicons name="lock-closed" size={24} color="#999" />
                        </View>
                      )}
                      <Image 
                        source={getBadgeImage(badge.requirementType)} 
                        className="w-24 h-24"
                        resizeMode="cover"
                      />
                    </View>
                    <Text 
                      className={`text-center font-bold text-xs ${isUnlocked ? 'text-white' : 'text-textMuted'}`}
                      numberOfLines={2}
                    >
                      {badge.name}
                    </Text>
                    <Text className="text-center text-[9px] text-textSecondary uppercase mt-1">
                      {badge.requirementValue} Days
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

        </ScrollView>
      </LinearGradient>
    </View>
  );
}
