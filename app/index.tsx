import { View, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 bg-background items-center justify-center p-6">
      <View className="flex-1 justify-center items-center">
        <Text className="text-primary text-5xl font-bold mb-4 tracking-widest">AURORA</Text>
        <Text className="text-textSecondary text-xl text-center font-light px-6 leading-relaxed">
          Understand yourself better every day.
        </Text>
      </View>
      
      <View className="w-full pb-10">
        <TouchableOpacity 
          className="bg-primary py-4 rounded-2xl w-full items-center shadow-lg"
          onPress={() => router.push('/onboarding')}
        >
          <Text className="text-background text-lg font-bold">Get Started</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          className="bg-surface py-4 rounded-2xl w-full items-center mt-4 border border-textMuted"
          onPress={() => router.push('/auth/login')}
        >
          <Text className="text-textPrimary text-lg font-semibold">I already have an account</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
