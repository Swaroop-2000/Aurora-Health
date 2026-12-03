import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withRepeat, Easing, withSequence } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

interface Props {
  progress: number; // 0 to 1
}

export default function VirtualWaterBottle({ progress }: Props) {
  const fillHeight = useSharedValue(0);
  const waveAnim1 = useSharedValue(0);
  const waveAnim2 = useSharedValue(0);

  useEffect(() => {
    fillHeight.value = withTiming(progress, { duration: 1500, easing: Easing.out(Easing.exp) });

    waveAnim1.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    waveAnim2.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [progress]);

  const fillStyle = useAnimatedStyle(() => {
    return {
      height: `${fillHeight.value * 100}%`,
    };
  });

  const wave1Style = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: waveAnim1.value * 10 - 5 }],
    };
  });

  const wave2Style = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: waveAnim2.value * 15 - 7.5 }],
    };
  });

  return (
    <View className="items-center justify-center py-4">
      <View 
        className="w-32 h-64 border-4 border-white/20 rounded-t-3xl rounded-b-3xl overflow-hidden bg-black/40 relative shadow-2xl"
        style={{ shadowColor: '#3b82f6', shadowOpacity: 0.3, shadowRadius: 20 }}
      >
        <View className="absolute bottom-0 w-full h-full justify-end">
          <Animated.View style={[styles.waterContainer, fillStyle]}>
            {/* Waves */}
            <Animated.View style={[styles.wave, wave1Style, { opacity: 0.6, top: -10 }]} />
            <Animated.View style={[styles.wave, wave2Style, { opacity: 0.8, top: -5 }]} />
            
            <LinearGradient
              colors={['#60a5fa', '#3b82f6', '#1d4ed8']}
              style={StyleSheet.absoluteFillObject}
            />
          </Animated.View>
        </View>
        
        {/* Glass Reflection */}
        <LinearGradient
          colors={['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.0)']}
          start={{ x: 0.1, y: 0.1 }}
          end={{ x: 0.4, y: 1 }}
          style={[StyleSheet.absoluteFillObject, { width: '30%', borderTopLeftRadius: 24, borderBottomLeftRadius: 24 }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  waterContainer: {
    width: '100%',
    overflow: 'hidden',
    position: 'absolute',
    bottom: 0,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  wave: {
    position: 'absolute',
    width: '200%',
    height: 40,
    backgroundColor: '#60a5fa',
    borderRadius: 100,
    left: '-50%',
  }
});
