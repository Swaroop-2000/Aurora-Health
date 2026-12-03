const fs = require('fs');

let signupCode = fs.readFileSync('app/auth/signup.tsx', 'utf8');

signupCode = signupCode.replace(
  "import { Ionicons } from '@expo/vector-icons';",
  "import { Ionicons } from '@expo/vector-icons';\nimport { createUserWithEmailAndPassword } from 'firebase/auth';\nimport { auth } from '../../firebaseConfig';\nimport { useGlobalHealth } from '../../context/GlobalContext';\nimport { Alert } from 'react-native';"
);

signupCode = signupCode.replace(
  "const [confirmPassword, setConfirmPassword] = useState('');",
  "const [confirmPassword, setConfirmPassword] = useState('');\n  const [isLoading, setIsLoading] = useState(false);\n  const { migrateDataToNewAccount } = useGlobalHealth();\n\n  const handleSignup = async () => {\n    if (password !== confirmPassword) {\n      Alert.alert('Error', 'Passwords do not match');\n      return;\n    }\n    setIsLoading(true);\n    try {\n      const userCredential = await createUserWithEmailAndPassword(auth, email, password);\n      await migrateDataToNewAccount(userCredential.user.uid);\n      router.replace('/onboarding');\n    } catch (error: any) {\n      Alert.alert('Signup Error', error.message);\n    } finally {\n      setIsLoading(false);\n    }\n  };\n\n  const handleOAuth = (provider: string) => {\n    Alert.alert('OAuth Setup Required', `To use \${provider} Sign In, you must first configure your Client IDs in the Google Cloud / Apple Developer Console, then implement the expo-auth-session hook here.`);\n  };"
);

signupCode = signupCode.replace(
  /onPress=\{\(\) => router\.replace\('\/\(tabs\)\/dashboard'\)\}/,
  "onPress={handleSignup}\n            disabled={isLoading}"
);

signupCode = signupCode.replace(
  ">Sign Up</Text>",
  ">{isLoading ? 'Creating Account...' : 'Sign Up'}</Text>"
);

signupCode = signupCode.replace(
  "className=\"flex-1 bg-surface border border-white/5 h-14 rounded-2xl flex-row items-center justify-center\"",
  "className=\"flex-1 bg-surface border border-white/5 h-14 rounded-2xl flex-row items-center justify-center\"\n              onPress={() => handleOAuth('Apple')}"
);

signupCode = signupCode.replace(
  "className=\"flex-1 bg-surface border border-white/5 h-14 rounded-2xl flex-row items-center justify-center\"",
  "className=\"flex-1 bg-surface border border-white/5 h-14 rounded-2xl flex-row items-center justify-center\"\n              onPress={() => handleOAuth('Google')}"
);

fs.writeFileSync('app/auth/signup.tsx', signupCode);


let loginCode = fs.readFileSync('app/auth/login.tsx', 'utf8');

loginCode = loginCode.replace(
  "import { Ionicons } from '@expo/vector-icons';",
  "import { Ionicons } from '@expo/vector-icons';\nimport { signInWithEmailAndPassword } from 'firebase/auth';\nimport { auth } from '../../firebaseConfig';"
);

loginCode = loginCode.replace(
  "const [password, setPassword] = useState('');",
  "const [password, setPassword] = useState('');\n  const [isLoading, setIsLoading] = useState(false);\n\n  const handleLogin = async () => {\n    setIsLoading(true);\n    try {\n      await signInWithEmailAndPassword(auth, email, password);\n      router.replace('/(tabs)/dashboard');\n    } catch (error: any) {\n      Alert.alert('Login Error', error.message);\n    } finally {\n      setIsLoading(false);\n    }\n  };\n\n  const handleOAuth = (provider: string) => {\n    Alert.alert('OAuth Setup Required', `To use \${provider} Log In, you must first configure your Client IDs in the Google Cloud / Apple Developer Console, then implement the expo-auth-session hook here.`);\n  };"
);

loginCode = loginCode.replace(
  "const handleSimulatedSocialLogin = (provider: string) => {\n    Alert.alert(\n      \"Simulated Backend Response\",\n      `The database shows this ${provider} email has never been used before. Creating a new account and redirecting to Onboarding to build the health profile!`,\n      [{ text: \"OK\", onPress: () => router.replace('/onboarding') }]\n    );\n  };",
  ""
);

loginCode = loginCode.replace(
  /onPress=\{\(\) => router\.replace\('\/\(tabs\)\/dashboard'\)\}/,
  "onPress={handleLogin}\n            disabled={isLoading}"
);

loginCode = loginCode.replace(
  ">Log In</Text>",
  ">{isLoading ? 'Logging In...' : 'Log In'}</Text>"
);

loginCode = loginCode.replace(/handleSimulatedSocialLogin/g, "handleOAuth");

fs.writeFileSync('app/auth/login.tsx', loginCode);

console.log('Auth screens updated!');
