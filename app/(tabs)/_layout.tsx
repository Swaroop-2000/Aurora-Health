import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ 
      headerShown: false,
      tabBarStyle: { 
        backgroundColor: '#121212', 
        borderTopWidth: 1, 
        borderTopColor: 'rgba(255,255,255,0.05)',
        height: Platform.OS === 'ios' ? 88 : 68, 
        paddingBottom: Platform.OS === 'ios' ? 28 : 10,
        paddingTop: 10
      },
      tabBarActiveTintColor: '#03DAC6',
      tabBarInactiveTintColor: '#666666'
    }}>
      <Tabs.Screen 
        name="dashboard" 
        options={{ 
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "home" : "home-outline"} size={24} color={color} />
          )
        }} 
      />
      <Tabs.Screen 
        name="companion" 
        options={{ 
          title: 'Aurora AI',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "sparkles" : "sparkles-outline"} size={24} color={color} />
          )
        }} 
      />
      <Tabs.Screen 
        name="profile" 
        options={{ 
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "person" : "person-outline"} size={24} color={color} />
          )
        }} 
      />
    </Tabs>
  );
}

