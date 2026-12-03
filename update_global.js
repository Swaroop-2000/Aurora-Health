const fs = require('fs');

let code = fs.readFileSync('context/GlobalContext.tsx', 'utf8');

// 1. Add imports
code = code.replace(
  "import { db } from '../firebaseConfig';",
  "import { db, auth } from '../firebaseConfig';"
);
code = code.replace(
  "import { doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';",
  "import { doc, onSnapshot, setDoc, updateDoc, getDoc, deleteDoc } from 'firebase/firestore';\nimport { onAuthStateChanged, User } from 'firebase/auth';"
);

// 2. Add User state
code = code.replace(
  "const [historicalStats, setHistoricalStats] = useState<DailyHistoricalStat[]>([]);",
  "const [historicalStats, setHistoricalStats] = useState<DailyHistoricalStat[]>([]);\n  const [currentUser, setCurrentUser] = useState<User | null>(null);"
);

// 3. Replace defaultUser with dynamic user
code = code.replace(
  /const userRef = doc\(db, 'users', 'defaultUser'\);/g,
  "const userRef = doc(db, 'users', currentUser?.uid || 'defaultUser');"
);

// 4. Update the main useEffect to handle Auth State AND Snapshot
const oldEffectRegex = /useEffect\(\(\) => \{\n    const userRef = doc\(db, 'users', currentUser\?\.uid \|\| 'defaultUser'\);\n    const unsubscribe = onSnapshot[\s\S]*?    \}\);\n\n    return \(\) => unsubscribe\(\);\n  \}, \[\]\);/m;

const newEffect = `useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    const userRef = doc(db, 'users', currentUser?.uid || 'defaultUser');
    const unsubscribe = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const todayStr = getLocalDateString();
        dbDateRef.current = data.lastUpdatedDate || todayStr;
        
        if (data.lastUpdatedDate !== todayStr) {
          
          let newHistory = data.historicalStats || [];
          if (data.lastUpdatedDate) {
            const activeCount = data.habits ? data.habits.filter((h: Habit) => h.status !== 'paused').length || 1 : 1;
            const completeCount = data.habits ? data.habits.filter((h: Habit) => h.status === 'completed').length : 0;
            const pastHabitPercentage = Math.round((completeCount / activeCount) * 100);
            const pastCalories = data.meals ? data.meals.reduce((sum: number, m: Meal) => sum + m.calories, 0) : 0;
            
            const newStat: DailyHistoricalStat = {
              date: data.lastUpdatedDate,
              hydrationAmount: data.hydrationAmount || 0,
              nutritionCalories: pastCalories,
              habitCompletion: pastHabitPercentage
            };
            newHistory = [...newHistory, newStat].slice(-30);
          }

          setHydrationAmount(0);
          setHydrationLogs([]);
          
          let resetHabits = [];
          if (data.habits) {
            resetHabits = data.habits.map((h: Habit) => {
              let newStreak = h.streak;
              if (h.status === 'pending') newStreak = 0;
              return { ...h, status: h.status === 'paused' ? 'paused' : 'pending', streak: newStreak };
            });
            setHabits(resetHabits);
          }

          setDoc(userRef, { 
            hydrationAmount: 0, hydrationLogs: [], habits: resetHabits,
            meals: [], historicalStats: newHistory, lastUpdatedDate: todayStr 
          }, { merge: true });
        } else {
          if (data.hydrationAmount !== undefined) setHydrationAmount(data.hydrationAmount);
          if (data.dailyGoal !== undefined) setDailyGoal(data.dailyGoal);
          if (data.hydrationLogs !== undefined) setHydrationLogs(data.hydrationLogs);
          if (data.profile !== undefined) setUserProfile(data.profile);
          if (data.sleepLogs !== undefined) setSleepLogs(data.sleepLogs);
          if (data.healthMemories !== undefined) setHealthMemories(data.healthMemories);
          if (data.historicalStats !== undefined) setHistoricalStats(data.historicalStats);
          
          if (data.meals !== undefined) {
            setMeals(data.meals);
          } else {
            setDoc(userRef, { meals }, { merge: true });
          }
          if (data.habits !== undefined) {
            setHabits(data.habits);
          } else {
            setDoc(userRef, { habits }, { merge: true });
          }
        }
      } else {
        const todayStr = getLocalDateString();
        setDoc(userRef, { 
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
          lastUpdatedDate: todayStr 
        }, { merge: true });
      }
    });

    return () => unsubscribe();
  }, [currentUser]);`;

code = code.replace(oldEffectRegex, newEffect);

// 5. Add migrateDataToNewAccount
const migrateLogic = `
  const migrateDataToNewAccount = async (newUid: string) => {
    try {
      const defaultRef = doc(db, 'users', 'defaultUser');
      const defaultSnap = await getDoc(defaultRef);
      if (defaultSnap.exists()) {
        const data = defaultSnap.data();
        const newRef = doc(db, 'users', newUid);
        await setDoc(newRef, data);
        await deleteDoc(defaultRef); // Wipe the default so it's fresh for next logout/install
        console.log("Data migrated successfully to", newUid);
      }
    } catch (err) {
      console.error("Migration failed", err);
    }
  };
`;

code = code.replace(
  "  const generateHealthMemories = async () => {",
  migrateLogic + "\n  const generateHealthMemories = async () => {"
);

// Add migrateDataToNewAccount to GlobalContextType
code = code.replace(
  "  activeNotifications: AppNotification[];",
  "  migrateDataToNewAccount: (newUid: string) => Promise<void>;\n  activeNotifications: AppNotification[];"
);

code = code.replace(
  "      historicalStats",
  "      migrateDataToNewAccount,\n      historicalStats"
);

fs.writeFileSync('context/GlobalContext.tsx', code);
console.log('GlobalContext updated!');
