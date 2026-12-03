import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Alert, AppState } from 'react-native';
import { db, auth } from '../firebaseConfig';
import { doc, onSnapshot, setDoc, updateDoc, getDoc, deleteDoc, deleteField, collection, getDocs } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export type HabitStatus = 'pending' | 'completed' | 'skipped' | 'paused';

export type DailyHistoricalStat = {
  date: string;
  hydrationAmount: number;
  nutritionCalories: number;
  habitCompletion: number;
};

export type AppNotification = {
  id: string;
  type: 'hydration' | 'sleep' | 'habit' | 'insight';
  title: string;
  message: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  timestamp: number;
};

export interface GlobalStreaks {
  hydration: number;
  sleep: number;
  nutrition: number;
  habits: number;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  unlockedAt: number | null;
  requirementType: 'hydration' | 'sleep' | 'nutrition' | 'habits';
  requirementValue: number;
}

export interface HydrationLog {
  id: string;
  amount: number;
  timestamp: string; // ISO date string
}

export interface SleepLog {
  id: string;
  date: string;
  hours: number;
  bedTime?: string;
  wakeTime?: string;
  targetBedTime?: string;
  targetWakeTime?: string;
}

export interface Habit {
  id: string;
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  status: HabitStatus;
  streak: number;
  timeOfDay: 'Morning' | 'Afternoon' | 'Evening';
}

export interface Meal {
  id: string;
  type: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: keyof typeof Ionicons.glyphMap;
}

export interface UserProfile {
  name: string;
  age: string;
  gender: string;
  height: string;
  weight: string;
  wakeUpTime: string;
  bedTime: string;
  activityLevel: string;
  dietaryPreference: string;
  occupationType: string;
  stressLevel: string;
  healthGoals: string[];
  isPro?: boolean;
}

interface GlobalContextType {
  userUid: string;
  demoMode: boolean;
  setDemoMode: (val: boolean) => Promise<void>;
  hydrationAmount: number;
  dailyGoal: number;
  hydrationLogs: HydrationLog[];
  addHydration: (amount: number) => void;
  setDailyGoal: React.Dispatch<React.SetStateAction<number>>;
  updateDailyGoal: (goal: number) => Promise<void>;
  sleepHours: number;
  sleepLogs: SleepLog[];
  logSleep: (hours: number, bedTime?: string, wakeTime?: string) => void;
  
  habits: Habit[];
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>;
  createHabit: (name: string, timeOfDay?: 'Morning' | 'Afternoon' | 'Evening') => void;
  completeHabit: (name: string) => void;
  updateHabitStatus: (id: string, status: HabitStatus) => void;
  deleteHabit: (id: string) => void;
  moveHabit: (index: number, direction: 'up' | 'down') => void;
  
  meals: Meal[];
  setMeals: React.Dispatch<React.SetStateAction<Meal[]>>;
  addMeal: (name: string, calories: number, type?: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks', customMacros?: { protein: number, carbs: number, fat: number }) => void;
  updateMeal: (id: string, updatedMeal: Partial<Meal>) => void;
  deleteMeal: (id: string) => void;

  historicalStats: DailyHistoricalStat[];

  measurementSystem: 'Metric' | 'Imperial';
  setMeasurementSystem: (system: 'Metric' | 'Imperial') => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  privacyAnalytics: boolean;
  setPrivacyAnalytics: (enabled: boolean) => void;
  connectedDevices: { fitbit: boolean; fitbitToken?: string };
  setConnectedDevices: React.Dispatch<React.SetStateAction<{ fitbit: boolean; fitbitToken?: string }>>;
  toggleFitbit: (val: boolean, token?: string) => Promise<void>;
  syncFitbitData: (token?: string) => Promise<void>;
  fitbitSteps: number;
  setFitbitSteps: React.Dispatch<React.SetStateAction<number>>;

  userProfile: UserProfile | null;
  setUserProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  updateUserProfile: (profile: UserProfile) => void;

  healthMemories: string[];
  setHealthMemories: React.Dispatch<React.SetStateAction<string[]>>;
  generateHealthMemories: () => Promise<void>;
  isGeneratingMemories: boolean;
  migrateDataToNewAccount: (newUid: string) => Promise<void>;
  activeNotifications: AppNotification[];
  unreadNotificationsCount: number;
  markNotificationsAsRead: () => void;
  dismissedNotificationIds: string[];
  dismissNotification: (id: string) => void;
  hasLocalData: () => Promise<boolean>;
  mergeDataWithAccount: (newUid: string) => Promise<void>;
  baseStreaks: GlobalStreaks;
  currentStreaks: GlobalStreaks;
  achievements: Badge[];
}

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

const DEFAULT_BADGES: Badge[] = [
  { id: 'hydro_bronze', name: 'Aqua Initiate', description: '3 Day Hydration Streak', icon: 'water', color: '#60a5fa', unlockedAt: null, requirementType: 'hydration', requirementValue: 3 },
  { id: 'hydro_silver', name: 'Hydro Homie', description: '7 Day Hydration Streak', icon: 'water', color: '#3b82f6', unlockedAt: null, requirementType: 'hydration', requirementValue: 7 },
  { id: 'hydro_gold', name: 'Ocean Master', description: '30 Day Hydration Streak', icon: 'water', color: '#2563eb', unlockedAt: null, requirementType: 'hydration', requirementValue: 30 },
  
  { id: 'sleep_bronze', name: 'Restful Rookie', description: '3 Day Sleep Streak', icon: 'moon', color: '#818cf8', unlockedAt: null, requirementType: 'sleep', requirementValue: 3 },
  { id: 'sleep_silver', name: 'Dream Weaver', description: '7 Day Sleep Streak', icon: 'moon', color: '#6366f1', unlockedAt: null, requirementType: 'sleep', requirementValue: 7 },
  { id: 'sleep_gold', name: 'Sleep Master', description: '30 Day Sleep Streak', icon: 'moon', color: '#4f46e5', unlockedAt: null, requirementType: 'sleep', requirementValue: 30 },

  { id: 'nutri_bronze', name: 'Healthy Eater', description: '3 Day Nutrition Streak', icon: 'nutrition', color: '#f87171', unlockedAt: null, requirementType: 'nutrition', requirementValue: 3 },
  { id: 'nutri_silver', name: 'Balanced Diet', description: '7 Day Nutrition Streak', icon: 'nutrition', color: '#ef4444', unlockedAt: null, requirementType: 'nutrition', requirementValue: 7 },
  { id: 'nutri_gold', name: 'Nutrition Ninja', description: '30 Day Nutrition Streak', icon: 'nutrition', color: '#dc2626', unlockedAt: null, requirementType: 'nutrition', requirementValue: 30 },

  { id: 'habit_bronze', name: 'Consistent', description: '3 Day Habit Streak', icon: 'flame', color: '#facc15', unlockedAt: null, requirementType: 'habits', requirementValue: 3 },
  { id: 'habit_silver', name: 'Disciplined', description: '7 Day Habit Streak', icon: 'flame', color: '#eab308', unlockedAt: null, requirementType: 'habits', requirementValue: 7 },
  { id: 'habit_gold', name: 'Unstoppable', description: '30 Day Habit Streak', icon: 'flame', color: '#ca8a04', unlockedAt: null, requirementType: 'habits', requirementValue: 30 },
];

export const GlobalProvider = ({ children }: { children: React.ReactNode }) => {
  const [hydrationAmount, setHydrationAmount] = useState(0);
  const [dailyGoal, setDailyGoal] = useState(2500);
  const [hydrationLogs, setHydrationLogs] = useState<HydrationLog[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [healthMemories, setHealthMemories] = useState<string[]>([]);
  const [isGeneratingMemories, setIsGeneratingMemories] = useState(false);
  const [historicalStats, setHistoricalStats] = useState<DailyHistoricalStat[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [deviceId, setDeviceId] = useState<string>('defaultUser');

  useEffect(() => {
    const getOrSetDeviceId = async () => {
      try {
        let id = await AsyncStorage.getItem('aurora_device_id');
        if (!id) {
          id = 'device_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
          await AsyncStorage.setItem('aurora_device_id', id);
        }
        setDeviceId(id);
      } catch (e) {
        setDeviceId('defaultUser');
      }
    };
    getOrSetDeviceId();
  }, []);
  const [baseStreaks, setBaseStreaks] = useState<GlobalStreaks>({ hydration: 0, sleep: 0, nutrition: 0, habits: 0 });
  const [achievements, setAchievements] = useState<Badge[]>(DEFAULT_BADGES);
  const [demoMode, setDemoModeState] = useState(false);
  const dbDateRef = useRef<string>('');
  const lastWipedDateRef = useRef<string>('');

  // Centralized flush queue
  const pendingUpdatesRef = useRef<Record<string, any>>({});
  const flushTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const queueFirebaseUpdate = (updates: Record<string, any>) => {
    // Merge into pending
    pendingUpdatesRef.current = { ...pendingUpdatesRef.current, ...updates };
    
    // Clear existing timeout
    if (flushTimeoutRef.current) clearTimeout(flushTimeoutRef.current);
    
    // Debounce flush by 500ms
    flushTimeoutRef.current = setTimeout(async () => {
      const updatesToPush = { ...pendingUpdatesRef.current };
      pendingUpdatesRef.current = {}; // reset
      try {
        const uid = auth.currentUser?.uid;
        if (!uid && deviceId === 'defaultUser') return;
        const userRef = doc(db, 'users', uid || deviceId);
        await updateDoc(userRef, updatesToPush).then(() => console.log('[GlobalContext] Batch updateDoc SUCCEEDED for keys:', Object.keys(updatesToPush)));
      } catch (err) {
        console.error("FIREBASE BATCH WRITE ERROR:", err);
      }
    }, 500);
  };

  const ensureCorrectDay = () => {
    const todayStr = getLocalDateString();
    if (dbDateRef.current && dbDateRef.current !== getLocalDateString()) {
      Alert.alert(
        "A New Day Has Begun!", 
        "Your dashboard is resetting for the new day. Please try logging this again in a moment."
      );
      const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
      setDoc(userRef, { _forceMidnightWipe: Date.now() }, { merge: true });
      return false;
    }
    return true;
  };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        const todayStr = getLocalDateString();
        if (dbDateRef.current && dbDateRef.current !== todayStr) {
          const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
          setDoc(userRef, { _forceMidnightWipe: Date.now() }, { merge: true });
        }
      }
    });
    return () => {
      subscription.remove();
    };
  }, [currentUser, deviceId]);

  // Calculate average sleep hours over last 7 entries
  const sleepHours = sleepLogs.length > 0 
    ? sleepLogs.slice(0, 7).reduce((sum, log) => sum + log.hours, 0) / Math.min(sleepLogs.length, 7)
    : 7.25;
  
  const [habits, setHabits] = useState<Habit[]>([
    { id: '1', name: 'Morning Meditation', icon: 'leaf', status: 'pending', streak: 0, timeOfDay: 'Morning' },
    { id: '2', name: 'Drink Water', icon: 'water', status: 'pending', streak: 0, timeOfDay: 'Morning' },
    { id: '3', name: 'Stretching', icon: 'body', status: 'pending', streak: 0, timeOfDay: 'Afternoon' },
    { id: '4', name: 'Reading', icon: 'book', status: 'pending', streak: 0, timeOfDay: 'Evening' },
    { id: '5', name: 'Supplements', icon: 'medical', status: 'paused', streak: 0, timeOfDay: 'Morning' },
  ]);

  const [meals, setMeals] = useState<Meal[]>([
    { id: '1', type: 'Breakfast', name: 'Oatmeal & Berries', calories: 320, protein: 12, carbs: 45, fat: 8, icon: 'sunny' },
    { id: '2', type: 'Snacks', name: 'Almonds', calories: 150, protein: 6, carbs: 5, fat: 12, icon: 'nutrition' },
  ]);
  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);
  const [persistedNotifications, setPersistedNotifications] = useState<AppNotification[]>([]);
  const [privacyAnalytics, setPrivacyAnalytics] = useState(true);
  const [connectedDevices, setConnectedDevices] = useState<{ fitbit: boolean; fitbitToken?: string }>({
    fitbit: false
  });
  const [fitbitSteps, setFitbitSteps] = useState(0);
  const [measurementSystem, setMeasurementSystem] = useState<'Metric' | 'Imperial'>('Metric');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
    const unsubscribe = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const todayStr = getLocalDateString();
        const isNewDay = data.lastUpdatedDate && data.lastUpdatedDate !== todayStr;
        const needsBackfill = !data.lastUpdatedDate;
        
                  dbDateRef.current = data.lastUpdatedDate || todayStr;
          
          let shouldUpdateDb = false;
          let dbUpdates: any = {};
          
          // DEDUPLICATE SLEEP LOGS AUTOMATICALLY ON LOAD
          if (data.sleepLogs && Array.isArray(data.sleepLogs)) {
            let deduped: any[] = [];
            let seen = new Set();
            let changed = false;
            for (let i = 0; i < data.sleepLogs.length; i++) {
              let log = data.sleepLogs[i];
              if (!seen.has(log.date)) {
                deduped.push(log);
                seen.add(log.date);
              } else {
                changed = true;
              }
            }
            if (changed) {
              data.sleepLogs = deduped;
              shouldUpdateDb = true;
              dbUpdates.sleepLogs = deduped;
            }
          }


        // 1. Handle midnight wipe if it's a new day or forced wipe
        if ((isNewDay || data._forceMidnightWipe) && lastWipedDateRef.current !== todayStr) {
          lastWipedDateRef.current = todayStr;
          const newHistory = data.historicalStats || [];
          const newStreaks = data.baseStreaks || { hydration: 0, sleep: 0, nutrition: 0, habits: 0 };
          
          if (data.lastUpdatedDate) {
            const activeCount = data.habits ? data.habits.filter((h: Habit) => h.status !== 'paused').length || 1 : 1;
            const completeCount = data.habits ? data.habits.filter((h: Habit) => h.status === 'completed').length : 0;
            const pastHabitPercentage = Math.round((completeCount / activeCount) * 100);
            const pastCalories = data.meals ? data.meals.reduce((sum: number, m: Meal) => sum + m.calories, 0) : 0;
            
            // Check sleep from previous day (last log)
            const pastSleep = data.sleepLogs && data.sleepLogs.length > 0 
                ? data.sleepLogs.some((l: SleepLog) => l.date === data.lastUpdatedDate) ? 8 : 0 
                : 0;
            
            const newStat: DailyHistoricalStat = {
              date: data.lastUpdatedDate,
              hydrationAmount: data.hydrationAmount || 0,
              nutritionCalories: pastCalories,
              habitCompletion: pastHabitPercentage
            };
            newHistory.push(newStat);
            
            if ((data.hydrationAmount || 0) >= (data.dailyGoal || 2500)) newStreaks.hydration += 1;
            else newStreaks.hydration = 0;
            
            if (pastSleep >= 7) newStreaks.sleep += 1;
            else newStreaks.sleep = 0;
            
            if (pastHabitPercentage === 100) newStreaks.habits += 1;
            else newStreaks.habits = 0;
          }

          let resetHabits: Habit[] = [];
          if (data.habits) {
            resetHabits = data.habits.map((h: Habit) => {
              let newStreak = h.streak;
              if (h.status === 'pending') newStreak = 0;
              return { ...h, status: h.status === 'paused' ? 'paused' : 'pending', streak: newStreak };
            });
          }

          setMeals([]);
          setHabits(resetHabits);
          setHydrationAmount(0);
          setHydrationLogs([]);
          
          dbUpdates.meals = [];
          dbUpdates.habits = resetHabits;
          dbUpdates.hydrationAmount = 0;
          dbUpdates.hydrationLogs = [];
          dbUpdates.historicalStats = newHistory;
          dbUpdates.baseStreaks = newStreaks;
          dbUpdates.lastUpdatedDate = todayStr;
          if (data._forceMidnightWipe) dbUpdates._forceMidnightWipe = false;
          
          dbDateRef.current = todayStr;
          shouldUpdateDb = true;

        } else {
          // 2. Normal Load for current day
          if (data.meals !== undefined) {
            setMeals(data.meals);
          } else {
            dbUpdates.meals = meals;
            shouldUpdateDb = true;
          }

          if (data.habits !== undefined) {
            setHabits(data.habits);
          } else {
            dbUpdates.habits = habits;
            shouldUpdateDb = true;
          }
          
          setHydrationAmount(data.hydrationAmount ?? 0);
          setHydrationLogs(data.hydrationLogs ?? []);
        }

        // 3. Load Persistent Data (Runs every time)
        setNotificationsEnabled(data.notificationsEnabled ?? true);
        setPrivacyAnalytics(data.privacyAnalytics ?? true);
        setMeasurementSystem(data.measurementSystem ?? 'Metric');
        setConnectedDevices(data.connectedDevices ?? { fitbit: false });
        setDemoModeState(data.demoMode ?? false);
                  const loadedProfile = data.profile || data.userProfile || null;
          setUserProfile(loadedProfile);
          
          let needsFreezeWrite = false;
          const mergedSleepLogs = (data.sleepLogs ?? []).map((l: any) => {
            if (!l.targetBedTime) {
              needsFreezeWrite = true;
              return {
                ...l,
                targetBedTime: loadedProfile?.bedTime || '10:30 PM',
                targetWakeTime: loadedProfile?.wakeUpTime || '06:30 AM'
              };
            }
            return l;
          });
          
          setSleepLogs(mergedSleepLogs);
          
          if (needsFreezeWrite) {
             const freezeRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
             setDoc(freezeRef, { sleepLogs: mergedSleepLogs }, { merge: true });
          }
          // Use snapshot data ONLY IF there isn't a pending write for these fields
          if (pendingUpdatesRef.current.healthMemories === undefined) setHealthMemories(data.healthMemories ?? []);
          if (pendingUpdatesRef.current.historicalStats === undefined) setHistoricalStats(data.historicalStats ?? []);
          if (pendingUpdatesRef.current.dismissedNotificationIds === undefined) setDismissedNotificationIds(data.dismissedNotificationIds ?? []);
          if (pendingUpdatesRef.current.persistedNotifications === undefined) setPersistedNotifications(data.persistedNotifications ?? []);
        
        // Migrate globalStreaks to baseStreaks if necessary
        if (data.baseStreaks !== undefined) {
            setBaseStreaks(data.baseStreaks);
        } else if (data.globalStreaks !== undefined) {
            setBaseStreaks(data.globalStreaks);
            setDoc(userRef, { baseStreaks: data.globalStreaks }, { merge: true });
        }
        
        if (data.achievements !== undefined) {
            const merged = DEFAULT_BADGES.map(db => {
              const found = data.achievements.find((a: Badge) => a.id === db.id);
              return found ? found : db;
            });
            setAchievements(merged);
        } else {
            setDoc(userRef, { achievements: DEFAULT_BADGES }, { merge: true });
        }

        if (shouldUpdateDb) {
          setDoc(userRef, dbUpdates, { merge: true });
        }
      } else {
        // If the document doesn't exist on the server, initialize it
        // We check !docSnap.metadata.fromCache to avoid wiping data if offline and missing cache
        if (!docSnap.metadata.fromCache || !currentUser) {
          const todayStr = getLocalDateString();
          const initialData = { 
            hydrationAmount: 0, dailyGoal: 2500, hydrationLogs: [], 
            meals: [
              { id: '1', type: 'Breakfast', name: 'Oatmeal & Berries', calories: 320, protein: 12, carbs: 45, fat: 8, icon: 'sunny' },
              { id: '2', type: 'Snacks', name: 'Almonds', calories: 150, protein: 6, carbs: 5, fat: 12, icon: 'nutrition' },
            ],
            habits: [
              { id: '1', name: 'Morning Meditation', icon: 'leaf', status: 'pending', streak: 0, timeOfDay: 'Morning' },
              { id: '2', name: 'Drink Water', icon: 'water', status: 'pending', streak: 0, timeOfDay: 'Morning' },
              { id: '3', name: 'Stretching', icon: 'body', status: 'pending', streak: 0, timeOfDay: 'Afternoon' },
              { id: '4', name: 'Reading', icon: 'book', status: 'pending', streak: 0, timeOfDay: 'Evening' },
              { id: '5', name: 'Supplements', icon: 'medical', status: 'paused', streak: 0, timeOfDay: 'Morning' },
            ],
            baseStreaks: { hydration: 0, sleep: 0, nutrition: 0, habits: 0 },
            achievements: DEFAULT_BADGES,
            lastUpdatedDate: todayStr,
            notificationsEnabled: true,
            privacyAnalytics: true,
            measurementSystem: 'Metric',
            connectedDevices: { fitbit: false }
          };
          
          // Clear local state immediately so we don't show old defaultUser data
          if (currentUser) {
            setHydrationAmount(0);
            setHydrationLogs([]);
            setMeals(initialData.meals as any);
            setHabits(initialData.habits as any);
            setDailyGoal(2500);
            setBaseStreaks(initialData.baseStreaks);
            setAchievements(DEFAULT_BADGES);
            setUserProfile(null);
          }

          setDoc(userRef, initialData, { merge: true });
        }
      }
    });

    return () => unsubscribe();
  }, [currentUser, deviceId]);

  const addHydration = async (amount: number) => {
    if (!ensureCorrectDay()) return;
    const todayStr = getLocalDateString();
    const newAmount = Math.min(dailyGoal, Math.max(0, hydrationAmount + amount));
    
    let newLogs = [...hydrationLogs];
    if (amount !== 0) {
      const newLog: HydrationLog = {
        id: Date.now().toString(),
        amount: amount,
        timestamp: new Date().toISOString()
      };
      newLogs = [newLog, ...newLogs];
    }

    setHydrationAmount(newAmount);
    setHydrationLogs(newLogs);
    
    try {
      const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
      queueFirebaseUpdate({ hydrationAmount: newAmount, hydrationLogs: newLogs });
    } catch (err) {
      console.error("Error updating hydration in Firebase:", err);
    }
  };

  const logSleep = async (hours: number, bedTime?: string, wakeTime?: string) => {
      if (!ensureCorrectDay()) return;
      
      const todayStr = getLocalDateString();
      
      setSleepLogs(currentLogs => {
        // Find all existing logs for today (in case there are duplicates from earlier bugs)
        const existingLogsForToday = currentLogs.filter(l => l.date === todayStr);
        
        // Remove ALL today's logs from the array so we can cleanly insert just ONE
        let finalLogs = currentLogs.filter(l => l.date !== todayStr);
        
        if (existingLogsForToday.length > 0) {
          // Take the most recent duplicate and update it
          const mostRecent = existingLogsForToday[0];
          const updatedLog = {
            ...mostRecent,
            hours,
            ...(bedTime ? { bedTime } : {}),
            ...(wakeTime ? { wakeTime } : {}),
            targetBedTime: userProfile?.bedTime || '10:30 PM',
            targetWakeTime: userProfile?.wakeUpTime || '06:30 AM'
          };
          finalLogs = [updatedLog, ...finalLogs];
        } else {
          // Create brand new log
          const newLog: SleepLog = {
            id: Date.now().toString(),
            date: todayStr,
            hours,
            targetBedTime: userProfile?.bedTime || '10:30 PM',
            targetWakeTime: userProfile?.wakeUpTime || '06:30 AM'
          };
          if (bedTime) newLog.bedTime = bedTime;
          if (wakeTime) newLog.wakeTime = wakeTime;
          finalLogs = [newLog, ...finalLogs];
        }
        
        // Firebase crashes if any object in the array has an undefined property.
        // Clean all logs to ensure no undefined values from previous failed attempts are saved.
        const cleanLogs = finalLogs.map(log => {
          const cleanLog: any = { ...log };
          Object.keys(cleanLog).forEach(key => {
            if (cleanLog[key] === undefined) {
              delete cleanLog[key];
            }
          });
          return cleanLog;
        });
        
        queueFirebaseUpdate({ sleepLogs: cleanLogs });
        
        return finalLogs;
      });
  };
  
  const syncHabitsToFirebase = async (newHabits: Habit[]) => {
    try {
      const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
      queueFirebaseUpdate({ habits: newHabits });
    } catch (err) {
      console.error("FIREBASE HABITS WRITE ERROR:", err); Alert.alert("Firebase Rejected Write", "Your Firebase Database is rejecting the save. Please check your Rules or Quota. Details: " + String(err));
    }
  };

  const createHabit = (name: string, timeOfDay: 'Morning'|'Afternoon'|'Evening' = 'Morning') => {
    if (!ensureCorrectDay()) return;
    if (habits.some(h => h.name.toLowerCase() === name.toLowerCase())) return;
    const newHabit: Habit = {
      id: Date.now().toString(),
      name,
      icon: 'star',
      status: 'pending',
      streak: 0,
      timeOfDay
    };
    const newHabits = [newHabit, ...habits];
    setHabits(newHabits);
    syncHabitsToFirebase(newHabits);
  };

  const completeHabit = (name: string) => {
    if (!ensureCorrectDay()) return;
    const newHabits = habits.map(h => {
      if (h.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(h.name.toLowerCase())) {
        if (h.status !== 'completed') {
           return { ...h, status: 'completed' as HabitStatus, streak: h.streak + 1 };
        }
      }
      return h;
    });
    setHabits(newHabits);
    syncHabitsToFirebase(newHabits);
  };

  const updateHabitStatus = (id: string, status: HabitStatus) => {
    if (!ensureCorrectDay()) return;
    const newHabits = habits.map(h => {
      if (h.id === id) {
        let newStreak = h.streak;
        // If it was not completed, and now it is, increment streak
        if (h.status !== 'completed' && status === 'completed') newStreak += 1;
        // If it was completed, and now it's not (undo), decrement streak
        if (h.status === 'completed' && status !== 'completed') newStreak = Math.max(0, newStreak - 1);
        
        return { ...h, status, streak: newStreak };
      }
      return h;
    });
    setHabits(newHabits);
    syncHabitsToFirebase(newHabits);
  };

  const deleteHabit = (id: string) => {
    if (!ensureCorrectDay()) return;
    const newHabits = habits.filter(h => h.id !== id);
    setHabits(newHabits);
    syncHabitsToFirebase(newHabits);
  };

  const moveHabit = (index: number, direction: 'up' | 'down') => {
    if (!ensureCorrectDay()) return;
    const newHabits = [...habits];
    if (direction === 'up' && index > 0) {
      [newHabits[index - 1], newHabits[index]] = [newHabits[index], newHabits[index - 1]];
      setHabits(newHabits);
      syncHabitsToFirebase(newHabits);
    } else if (direction === 'down' && index < newHabits.length - 1) {
      [newHabits[index + 1], newHabits[index]] = [newHabits[index], newHabits[index + 1]];
      setHabits(newHabits);
      syncHabitsToFirebase(newHabits);
    }
  };

  const updateUserProfile = async (profile: UserProfile) => {
      setUserProfile(profile);
      
      const weightNum = parseFloat(profile.weight);
      let calculatedGoal = dailyGoal;
      if (!isNaN(weightNum) && weightNum > 0) {
        calculatedGoal = Math.round(weightNum * 35);
        if (calculatedGoal < 1500) calculatedGoal = 1500;
        if (calculatedGoal > 4000) calculatedGoal = 4000;
        setDailyGoal(calculatedGoal);
      }
      
      const todayStr = getLocalDateString();
      
      setSleepLogs(currentLogs => {
        let changedSleep = false;
        
        // Find all existing logs for today
        const existingLogsForToday = currentLogs.filter(l => l.date === todayStr);
        let finalLogs = currentLogs.filter(l => l.date !== todayStr);
        
        if (existingLogsForToday.length > 0) {
          changedSleep = true;
          // Take the most recent one and update its schedule target, deleting any duplicates
          const mostRecent = existingLogsForToday[0];
          const updatedLog = {
            ...mostRecent,
            targetBedTime: profile.bedTime || '10:30 PM',
            targetWakeTime: profile.wakeUpTime || '06:30 AM'
          };
          finalLogs = [updatedLog, ...finalLogs];
        } else {
          finalLogs = currentLogs;
        }
        
        try {
          if (changedSleep) {
            queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal, sleepLogs: finalLogs });
          } else {
            queueFirebaseUpdate({ profile, dailyGoal: calculatedGoal });
          }
        } catch (err) {
          console.error("Error updating user profile in Firebase:", err);
        }
        
        return finalLogs;
      });
    };

  const syncMealsToFirebase = async (newMeals: Meal[]) => {
    try {
      const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
      queueFirebaseUpdate({ meals: newMeals });
    } catch (err) {
      console.error("FIREBASE MEALS WRITE ERROR:", err); Alert.alert("Firebase Rejected Write", "Your Firebase Database is rejecting the save. Please check your Rules or Quota. Details: " + String(err));
    }
  };

  const addMeal = (name: string, calories: number, type: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks' = 'Snacks', customMacros?: { protein: number, carbs: number, fat: number }) => {
    if (!ensureCorrectDay()) return;
    const newMeal: Meal = {
      id: Date.now().toString(),
      type,
      name,
      calories,
      protein: customMacros ? customMacros.protein : Math.round(calories * 0.05), 
      carbs: customMacros ? customMacros.carbs : Math.round(calories * 0.1),
      fat: customMacros ? customMacros.fat : Math.round(calories * 0.03),
      icon: type === 'Breakfast' ? 'sunny' : type === 'Lunch' ? 'fast-food' : type === 'Dinner' ? 'restaurant' : 'nutrition'
    };
    const newMeals = [...meals, newMeal];
    setMeals(newMeals);
    syncMealsToFirebase(newMeals);
  };

  const updateMeal = (id: string, updatedFields: Partial<Meal>) => {
    if (!ensureCorrectDay()) return;
    const newMeals = meals.map(m => m.id === id ? { ...m, ...updatedFields } : m);
    setMeals(newMeals);
    syncMealsToFirebase(newMeals);
  };

  const deleteMeal = (id: string) => {
    const newMeals = meals.filter(m => m.id !== id);
    setMeals(newMeals);
    syncMealsToFirebase(newMeals);
  };

  const toggleFitbit = async (val: boolean, token?: string) => {
    if (!currentUser) return;
    const newDevices = { ...connectedDevices, fitbit: val, fitbitToken: token || null };
    setConnectedDevices(newDevices as any);
    const userRef = doc(db, 'users', currentUser.uid);
    queueFirebaseUpdate({ connectedDevices: newDevices });
    
    if (val && token) {
      await syncFitbitData(token);
    }
  };

  const syncFitbitData = async (token?: string) => {
    const activeToken = token || connectedDevices.fitbitToken;
    if (!activeToken) return;

    try {
      console.log('Syncing real Fitbit/Google Fit data with token:', activeToken);
      const res = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          aggregateBy: [{ dataTypeName: 'com.google.step_count.delta' }],
          bucketByTime: { durationMillis: 86400000 },
          startTimeMillis: new Date().setHours(0, 0, 0, 0),
          endTimeMillis: new Date().getTime(),
        }),
      });
      const data = await res.json();
      
      let steps = 0;
      if (data.bucket && data.bucket[0] && data.bucket[0].dataset[0].point.length > 0) {
        steps = data.bucket[0].dataset[0].point[0].value[0].intVal;
      }
      
      setFitbitSteps(steps);
      console.log('Successfully fetched steps:', steps);
    } catch (err) {
      console.error('Fitbit Sync Error:', err);
    }
  };

  useEffect(() => {
    if (connectedDevices.fitbit && connectedDevices.fitbitToken) {
      syncFitbitData();
    }
  }, [connectedDevices.fitbit, connectedDevices.fitbitToken]);

  const updateDailyGoal = async (goal: number) => {
    setDailyGoal(goal);
    if (currentUser) {
      const userRef = doc(db, 'users', currentUser.uid);
      queueFirebaseUpdate({ dailyGoal: goal });
    }
  };

  const updateMeasurementSystem = async (system: 'Metric' | 'Imperial') => {
    setMeasurementSystem(system);
    if (currentUser) {
      const userRef = doc(db, 'users', currentUser.uid);
      queueFirebaseUpdate({ measurementSystem: system });
    }
  };

  const updateNotificationsEnabled = async (enabled: boolean) => {
    setNotificationsEnabled(enabled);
    if (currentUser) {
      const userRef = doc(db, 'users', currentUser.uid);
      queueFirebaseUpdate({ notificationsEnabled: enabled });
    }
  };

  const updateDemoMode = async (val: boolean) => {
    setDemoModeState(val);
    if (currentUser) {
      const userRef = doc(db, 'users', currentUser.uid);
      queueFirebaseUpdate({ demoMode: val });
    }
  };

  const updatePrivacyAnalytics = async (enabled: boolean) => {
    setPrivacyAnalytics(enabled);
    if (currentUser) {
      const userRef = doc(db, 'users', currentUser.uid);
      queueFirebaseUpdate({ privacyAnalytics: enabled });
    }
  };

  const migrateChats = async (oldUid: string, newUid: string) => {
    try {
      const oldChatsRef = collection(db, 'users', oldUid, 'chats');
      const oldChatsSnap = await getDocs(oldChatsRef);
      for (const chatDoc of oldChatsSnap.docs) {
        await setDoc(doc(db, 'users', newUid, 'chats', chatDoc.id), chatDoc.data());
      }
    } catch (err) {
      console.error("Failed to migrate chats:", err);
    }
  };

  const migrateDataToNewAccount = async (newUid: string) => {
    try {
      const defaultRef = doc(db, 'users', deviceId);
      const defaultSnap = await getDoc(defaultRef);
      if (defaultSnap.exists()) {
        const data = defaultSnap.data();
        
        // CRITICAL FIX: Never migrate profile, settings, or devices from defaultUser!
        delete data.profile;
        delete data.userProfile;
        delete data.measurementSystem;
        delete data.connectedDevices;
        delete data.notificationsEnabled;
        delete data.demoMode;
        
        const newRef = doc(db, 'users', newUid);
        await setDoc(newRef, data);
        await migrateChats(deviceId, newUid);
        await deleteDoc(defaultRef); // Wipe the default so it's fresh for next logout/install
        console.log("Data migrated successfully to", newUid);
      }
    } catch (err) {
      console.error("Migration failed", err);
    }
  };

  const hasLocalData = async () => {
    try {
      const defaultRef = doc(db, 'users', deviceId);
      const defaultSnap = await getDoc(defaultRef);
      if (defaultSnap.exists()) {
        const data = defaultSnap.data();
        if (data.hydrationAmount > 0 || (data.sleepLogs && data.sleepLogs.length > 0)) {
          return true;
        }
        if (data.habits && data.habits.some((h: Habit) => h.status === 'completed')) {
          return true;
        }
        if (data.meals && (data.meals.length !== 2 || data.meals.some((m: Meal) => m.id !== '1' && m.id !== '2'))) {
          return true;
        }
      }
      return false;
    } catch (err) {
      console.error("Error checking local data", err);
      return false;
    }
  };

  const mergeDataWithAccount = async (newUid: string) => {
    try {
      const defaultRef = doc(db, 'users', deviceId);
      const newRef = doc(db, 'users', newUid);
      
      const [defaultSnap, newSnap] = await Promise.all([
        getDoc(defaultRef),
        getDoc(newRef)
      ]);

      if (defaultSnap.exists()) {
        const localData = defaultSnap.data();
        
        // CRITICAL FIX: Never merge profile, settings, or devices from defaultUser!
        // These belong to the account, not the anonymous device session.
        delete localData.profile;
        delete localData.userProfile;
        delete localData.measurementSystem;
        delete localData.connectedDevices;
        delete localData.notificationsEnabled;
        delete localData.demoMode;
        
        if (newSnap.exists()) {
          const cloudData = newSnap.data();
          
          const mergedHydration = (cloudData.hydrationAmount || 0) + (localData.hydrationAmount || 0);
          const mergedSleepLogs = [...(localData.sleepLogs || []), ...(cloudData.sleepLogs || [])];
          const mergedHydroLogs = [...(localData.hydrationLogs || []), ...(cloudData.hydrationLogs || [])];
          
          const cloudHabits = cloudData.habits || [];
          const localHabits = localData.habits || [];
          
          // Start with a copy of cloud habits
          const mergedHabits = [...cloudHabits];
          
          localHabits.forEach((lh: Habit) => {
            const existingIndex = mergedHabits.findIndex(ch => ch.id === lh.id);
            if (existingIndex >= 0) {
              // If it exists in cloud, preserve local completion status
              if (lh.status === 'completed' && mergedHabits[existingIndex].status !== 'completed') {
                mergedHabits[existingIndex] = { ...mergedHabits[existingIndex], status: 'completed', streak: mergedHabits[existingIndex].streak + 1 };
              }
            } else {
              // If it's a custom habit added locally, add it to the merged array
              mergedHabits.push(lh);
            }
          });

          const mergedMeals = [...(localData.meals || []), ...(cloudData.meals || [])];

          await setDoc(newRef, {
            ...cloudData,
            hydrationAmount: mergedHydration,
            sleepLogs: mergedSleepLogs,
            hydrationLogs: mergedHydroLogs,
            habits: mergedHabits.length > 0 ? mergedHabits : localHabits,
            meals: mergedMeals,
            lastUpdatedDate: getLocalDateString()
          }, { merge: true });
          
        } else {
          await setDoc(newRef, {
            ...localData,
            lastUpdatedDate: getLocalDateString()
          }, { merge: true });
        }
        
        await migrateChats(deviceId, newUid);
        await deleteDoc(defaultRef);
        console.log("Data merged successfully to", newUid);
      }
    } catch (err) {
      console.error("Merge failed", err);
    }
  };

  const generateHealthMemories = async () => {
    setIsGeneratingMemories(true);
    try {
      const GROQ_TOKEN = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "";
      const LLAMA_URL = "https://api.groq.com/openai/v1/chat/completions";

      const prompt = `You are Aurora, an AI health companion. Analyze the user's data and deduce 1-3 deep, insightful observations about their lifestyle. Focus on patterns in sleep, habits, hydration, and nutrition.
User Data:
Sleep: ${sleepHours} hours average. Logs: ${JSON.stringify(sleepLogs.slice(0,7))}
Hydration: ${hydrationAmount} / ${dailyGoal} today.
Habits: ${JSON.stringify(habits.map(h => ({name: h.name, status: h.status, streak: h.streak})))}
Meals: ${JSON.stringify(meals.map(m => ({name: m.name, cals: m.calories})))}

Respond ONLY with a JSON array of strings. Each string should be a short, perceptive observation (e.g. "Struggles with evening habits but dominates morning routines", "Sleep is highly inconsistent during the week", "Consistently hits hydration goals early").
Format:
{
  "memories": ["Memory 1", "Memory 2"]
}`;

      const response = await fetch(LLAMA_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.7,
          response_format: { type: "json_object" }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const result = JSON.parse(data.choices?.[0]?.message?.content || "{}");
        if (result.memories && Array.isArray(result.memories)) {
          const safeMemories = result.memories.map((m: any) => typeof m === 'string' ? m : JSON.stringify(m));
          setHealthMemories(safeMemories);
          const userRef = doc(db, 'users', auth.currentUser?.uid || deviceId);
          queueFirebaseUpdate({ healthMemories: safeMemories });
        }
      }
    } catch (error) {
      console.log("Failed to generate memories", error);
    } finally {
      setIsGeneratingMemories(false);
    }
  };

  // Compute dynamic streaks based on today's performance
  const currentStreaks = useMemo(() => {
    const activeCount = habits.filter(h => h.status !== 'paused').length || 1;
    const completeCount = habits.filter(h => h.status === 'completed').length;
    const pastHabitPercentage = Math.round((completeCount / activeCount) * 100);
    const pastCalories = meals.reduce((sum, m) => sum + m.calories, 0);
    
    // Sleep is usually logged for the previous night. If logged today, it counts.
    const hasLoggedSleepToday = sleepLogs.some(log => log.date === dbDateRef.current);

    return {
      hydration: baseStreaks.hydration + (hydrationAmount >= dailyGoal ? 1 : 0),
      sleep: baseStreaks.sleep + (hasLoggedSleepToday ? 1 : 0),
      nutrition: baseStreaks.nutrition + (pastCalories >= 1500 ? 1 : 0), // Assuming 1500 is a basic target
      habits: baseStreaks.habits + (pastHabitPercentage === 100 ? 1 : 0)
    };
  }, [baseStreaks, hydrationAmount, dailyGoal, habits, meals, sleepLogs]);

  useEffect(() => {
    if (!currentUser) return;
    const currentHour = new Date().getHours();
    const todayStr = getLocalDateString();
    let addedAny = false;
    const newNotifs = [...persistedNotifications];
    
    const addNotif = (notif: Omit<AppNotification, 'timestamp'>) => {
      if (!newNotifs.some(n => n.id === notif.id)) {
        newNotifs.push({ ...notif, timestamp: Date.now() });
        addedAny = true;
      }
    };
    
    const getPhrase = (phrases: string[]) => phrases[Math.floor(Math.random() * phrases.length)];
    
    // Hydration
    const remainingHydration = dailyGoal - hydrationAmount;
    if (remainingHydration > 0 && remainingHydration <= 350) {
      addNotif({
        id: `hydro_1_${todayStr}`,
        type: 'hydration',
        title: getPhrase(["Water you waiting for?", "Almost there!", "Sip sip hooray!"]),
        message: `You've had ${hydrationAmount}ml today. You're just ${remainingHydration}ml away from your ${dailyGoal}ml goal!`,
        icon: 'water',
        color: '#3b82f6'
      });
    } else if (remainingHydration > dailyGoal * 0.5 && currentHour >= 14) {
      addNotif({
        id: `hydro_2_${todayStr}`,
        type: 'hydration',
        title: getPhrase(["Thirsty yet?", "Stay liquid!", "Hydration check!"]),
        message: `You've only had ${hydrationAmount}ml out of your ${dailyGoal}ml goal. Try to drink a few glasses this afternoon.`,
        icon: 'water',
        color: '#3b82f6'
      });
    }

    // Sleep
    const hasLoggedSleepToday = sleepLogs.some(log => log.date === todayStr);
    if (currentHour >= 20 && currentHour <= 23) {
      addNotif({
        id: `sleep_1_${todayStr}`,
        type: 'sleep',
        title: getPhrase(["The Sandman is calling.", "Time to unplug.", "Ready to recharge?"]),
        message: "It's past 8:00 PM. Starting your bedtime routine now will help you get those perfect hours of deep sleep.",
        icon: 'moon',
        color: '#6366f1'
      });
    } else if (currentHour >= 7 && currentHour <= 10 && !hasLoggedSleepToday) {
      addNotif({
        id: `sleep_2_${todayStr}`,
        type: 'sleep',
        title: getPhrase(["Rise and shine!", "Morning glory!", "Did you sleep well?"]),
        message: "We noticed you haven't logged your sleep from last night. Log it now to keep your recovery metrics accurate.",
        icon: 'moon',
        color: '#6366f1'
      });
    }

    // Habits
    habits.forEach(habit => {
      if (habit.streak >= 5) {
        addNotif({
          id: `habit_${habit.id}_streak_${habit.streak}`,
          type: 'habit',
          title: getPhrase(["On fire!", "Unstoppable!", "Streak master!"]),
          message: `Incredible! You've completed "${habit.name}" for ${habit.streak} days in a row. Keep the momentum going!`,
          icon: 'flame',
          color: '#eab308'
        });
      }
    });

    const pendingMorningHabits = habits.filter(h => h.timeOfDay === 'Morning' && h.status === 'pending');
    if (pendingMorningHabits.length > 0 && currentHour >= 8 && currentHour <= 11) {
      addNotif({
        id: `habit_morning_reminder_${todayStr}`,
        type: 'habit',
        title: getPhrase(["Seize the day!", "Morning checklist!", "Start strong!"]),
        message: `You still have ${pendingMorningHabits.length} morning habits to complete: ${pendingMorningHabits.map(h => h.name).join(', ')}.`,
        icon: 'list',
        color: '#eab308'
      });
    }

    const pendingEveningHabits = habits.filter(h => h.timeOfDay === 'Evening' && h.status === 'pending');
    if (pendingEveningHabits.length > 0 && currentHour >= 18 && currentHour <= 22) {
      addNotif({
        id: `habit_evening_reminder_${todayStr}`,
        type: 'habit',
        title: getPhrase(["Wrap it up!", "Evening routine!", "Don't break the chain!"]),
        message: `You have ${pendingEveningHabits.length} evening habits left: ${pendingEveningHabits.map(h => h.name).join(', ')}. Finish strong!`,
        icon: 'list',
        color: '#eab308'
      });
    }

    const hasLunch = meals.some(m => m.type === 'Lunch');
    const hasDinner = meals.some(m => m.type === 'Dinner');

    if (currentHour >= 12 && currentHour <= 15 && !hasLunch) {
      addNotif({
        id: `meal_lunch_reminder_${todayStr}`,
        type: 'insight',
        title: getPhrase(["Fuel up!", "Midday energy!", "Lunchtime!"]),
        message: "You haven't logged lunch yet. Keeping track of your midday meal helps Aurora balance your daily macros.",
        icon: 'nutrition',
        color: '#4ade80'
      });
    }

    if (currentHour >= 18 && currentHour <= 22 && !hasDinner) {
      addNotif({
        id: `meal_dinner_reminder_${todayStr}`,
        type: 'insight',
        title: getPhrase(["Dinner is served?", "Evening fuel!", "What's on the menu?"]),
        message: "Don't forget to log your dinner! Accurate calorie tracking is essential for your long-term health goals.",
        icon: 'restaurant',
        color: '#4ade80'
      });
    }

    // Insights from Aurora AI
    healthMemories.forEach((memory, idx) => {
      addNotif({
        id: `insight_${idx}_${todayStr}`, // Assuming healthMemories might regenerate or persist daily
        type: 'insight',
        title: getPhrase(["Aurora has an idea.", "A new perspective.", "Health insight ready!"]),
        message: memory,
        icon: 'sparkles',
        color: '#a855f7'
      });
    });

    // Achievements Check
    let achievementsUpdated = false;
    const newAchievements = [...achievements];
    
    newAchievements.forEach((badge, idx) => {
      if (!badge.unlockedAt) {
        const streakVal = currentStreaks[badge.requirementType as keyof GlobalStreaks] || 0;
        if (streakVal >= badge.requirementValue) {
          achievementsUpdated = true;
          newAchievements[idx] = { ...badge, unlockedAt: Date.now() };
          
          addNotif({
            id: `badge_unlocked_${badge.id}`,
            type: 'insight',
            title: `Achievement Unlocked!`,
            message: `Congratulations! You've unlocked the "${badge.name}" badge for your ${badge.requirementValue}-day ${badge.requirementType} streak!`,
            icon: 'trophy',
            color: '#fbbf24' // Gold color for badges
          });
        }
      }
    });

    if (addedAny) {
      setPersistedNotifications(newNotifs);
      queueFirebaseUpdate({ persistedNotifications: newNotifs });
    }
    
    if (achievementsUpdated) {
      setAchievements(newAchievements);
      queueFirebaseUpdate({ achievements: newAchievements });
    }
  }, [hydrationAmount, sleepLogs, habits, meals, healthMemories, dailyGoal, currentUser, persistedNotifications, currentStreaks, achievements]);

  const activeNotifications = persistedNotifications
    .filter(n => !dismissedNotificationIds.includes(n.id))
    .sort((a, b) => b.timestamp - a.timestamp);

  const unreadNotificationsCount = activeNotifications.filter(n => !seenNotificationIds.includes(n.id)).length;

  const markNotificationsAsRead = () => {
    const ids = activeNotifications.map(n => n.id);
    setSeenNotificationIds(prev => Array.from(new Set([...prev, ...ids])));
  };

  const dismissNotification = async (id: string) => {
    setDismissedNotificationIds(prev => {
      const newDismissed = [...prev, id];
      try {
        queueFirebaseUpdate({ dismissedNotificationIds: newDismissed });
      } catch (e) {}
      return newDismissed;
    });
  };

  return (
    <GlobalContext.Provider value={{
      userUid: auth.currentUser?.uid || deviceId,
      hydrationAmount, addHydration,
      dailyGoal, setDailyGoal, updateDailyGoal,
      hydrationLogs,
      sleepHours, sleepLogs, logSleep,
      habits, setHabits, createHabit, completeHabit, updateHabitStatus, deleteHabit, moveHabit,
      meals, setMeals, addMeal, updateMeal, deleteMeal,
      measurementSystem, setMeasurementSystem: updateMeasurementSystem,
      notificationsEnabled, setNotificationsEnabled: updateNotificationsEnabled,
      privacyAnalytics, setPrivacyAnalytics: updatePrivacyAnalytics,
      connectedDevices, setConnectedDevices, toggleFitbit, syncFitbitData, fitbitSteps, setFitbitSteps,
      userProfile, setUserProfile, updateUserProfile,
      healthMemories, setHealthMemories, generateHealthMemories, isGeneratingMemories,
      activeNotifications, unreadNotificationsCount, markNotificationsAsRead,
      dismissedNotificationIds, dismissNotification,
      migrateDataToNewAccount, hasLocalData, mergeDataWithAccount,
      historicalStats, baseStreaks, currentStreaks, achievements,
      demoMode, setDemoMode: updateDemoMode
    }}>
      {children}
    </GlobalContext.Provider>
  );
};

export const useGlobalHealth = () => {
  const context = useContext(GlobalContext);
  if (!context) throw new Error("useGlobalHealth must be used within GlobalProvider");
  return context;
};

