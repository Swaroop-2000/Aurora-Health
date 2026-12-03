import React, { useEffect, useState, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Animated, PanResponder, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlobalHealth } from '../context/GlobalContext';

const { width } = Dimensions.get('window');

const getTimeAgo = (timestamp: number) => {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

const SwipeableNotification = ({ notif, onDismiss, now }: { notif: any, onDismiss: (id: string) => void, now: number }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const pan = useRef(new Animated.ValueXY()).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (e, gestureState) => {
        // Only trigger if swiping horizontally more than vertically
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 10;
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x }], { useNativeDriver: false }),
      onPanResponderRelease: (e, gestureState) => {
        if (gestureState.dx < -width * 0.25) {
          // Swipe left threshold crossed
          Animated.parallel([
            Animated.timing(pan.x, { toValue: -width, duration: 200, useNativeDriver: false }),
            Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: false })
          ]).start(() => {
            onDismiss(notif.id);
          });
        } else {
          // Snap back
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
        }
      }
    })
  ).current;

  return (
    <Animated.View 
      {...panResponder.panHandlers} 
      style={{ transform: [{ translateX: pan.x }], opacity, marginBottom: 16 }}
    >
      <View className="bg-red-500/80 absolute inset-0 rounded-3xl justify-center items-end px-8 border border-red-500">
        <Ionicons name="trash-outline" size={24} color="#FFF" />
      </View>
      <TouchableOpacity 
        activeOpacity={1} 
        onPress={() => setIsExpanded(!isExpanded)} 
        className="bg-surface p-5 rounded-3xl border border-white/10 shadow-lg shadow-black/30"
      >
        <View className="flex-row items-start relative overflow-hidden">
          {/* Icon Container */}
          <View 
            className="w-12 h-12 rounded-2xl items-center justify-center mr-4 border mt-1 flex-shrink-0"
            style={{ backgroundColor: `${notif.color}20`, borderColor: `${notif.color}40` }}
          >
            <Ionicons name={notif.icon} size={24} color={notif.color} />
          </View>

          {/* Content */}
          <View className="flex-1">
            <View className="flex-row justify-between items-start mb-1">
              <Text className="text-white font-bold text-lg tracking-wide flex-1 mr-2">{notif.title}</Text>
              <View className="flex-row items-center mt-1">
                <Text className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mr-2">{getTimeAgo(notif.timestamp)}</Text>
                <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={14} color="#888" />
              </View>
            </View>
            <Text className="text-gray-400 text-xs font-medium uppercase tracking-widest mt-1">Tap to {isExpanded ? 'hide' : 'view'} details</Text>
            {isExpanded && (
              <View className="mt-4 pt-4 border-t border-white/5">
                <Text className="text-gray-300 text-sm leading-relaxed">{notif.message}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function NotificationsScreen() {
  const { activeNotifications, unreadNotificationsCount, markNotificationsAsRead, dismissNotification } = useGlobalHealth();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    markNotificationsAsRead();
    
    // Force re-render every minute so timeAgo updates smoothly
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <View className="flex-1 bg-background">
      <LinearGradient colors={['#1e1b4b', '#121212']} locations={[0, 0.4]} style={{ flex: 1 }}>
        
        {/* Premium Header */}
        <View className="pt-16 pb-4 px-6 flex-row items-center justify-between z-10">
          <View className="flex-row items-center">
            <TouchableOpacity onPress={() => router.back()} className="mr-5 w-11 h-11 rounded-full bg-white/10 items-center justify-center border border-white/20 shadow-sm shadow-black/50">
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View>
              <Text className="text-white text-3xl font-extrabold tracking-wider">Notifications</Text>
              <Text className="text-primary text-[10px] tracking-widest uppercase font-bold mt-1">Personalized Alerts</Text>
            </View>
          </View>
          <View className="relative w-11 h-11 rounded-full bg-primary/20 items-center justify-center border border-primary/30 shadow-md shadow-primary/20">
             <Ionicons name="notifications" size={18} color="#03DAC6" />
             {/* The badge here shouldn't show unread count if we just marked them as read on mount, but we can show total notifications */}
             {unreadNotificationsCount > 0 && (
               <View className="absolute top-2 right-2.5 w-2.5 h-2.5 bg-red-500 rounded-full border border-primary/30" />
             )}
          </View>
        </View>

        <ScrollView className="flex-1 px-6 pt-4" showsVerticalScrollIndicator={false}>
          
          {activeNotifications.length === 0 ? (
            <View className="flex-1 items-center justify-center mt-20">
              <View className="w-24 h-24 rounded-full bg-white/5 items-center justify-center mb-6 border border-white/10 shadow-lg shadow-black/50">
                <Ionicons name="checkmark-done-circle-outline" size={48} color="#888" />
              </View>
              <Text className="text-white text-xl font-bold mb-2 tracking-wide">All caught up!</Text>
              <Text className="text-gray-400 text-center px-8 leading-relaxed">
                You have no new notifications right now. Aurora will alert you when you have new insights.
              </Text>
            </View>
          ) : (
            <View className="pb-20">
              {activeNotifications.map((notif, index) => (
                <SwipeableNotification key={notif.id || index} notif={notif} onDismiss={dismissNotification} now={now} />
              ))}
            </View>
          )}

        </ScrollView>
      </LinearGradient>
    </View>
  );
}
