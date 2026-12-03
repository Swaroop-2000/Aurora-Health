const fs = require('fs');

const GOOGLE_CLIENT_ID = "674297555728-10ru0jarkte1h5co03os1vcarpq3sjq0.apps.googleusercontent.com";

const addGoogleAuth = (filePath) => {
  let code = fs.readFileSync(filePath, 'utf8');

  // Add imports
  code = code.replace(
    "import { auth } from '../../firebaseConfig';",
    "import { auth } from '../../firebaseConfig';\nimport { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';\nimport * as WebBrowser from 'expo-web-browser';\nimport * as Google from 'expo-auth-session/providers/google';\n\nWebBrowser.maybeCompleteAuthSession();"
  );
  
  // Also add useEffect to imports
  if (!code.includes("useEffect")) {
    code = code.replace(
      "import React, { useState } from 'react';",
      "import React, { useState, useEffect } from 'react';"
    );
  }

  // Add the Google Hook inside the component
  const hookCode = `
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: '${GOOGLE_CLIENT_ID}',
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      setIsLoading(true);
      signInWithCredential(auth, credential)
        .then(async (userCredential) => {
          ${filePath.includes('signup') ? "await migrateDataToNewAccount(userCredential.user.uid);\n          router.replace('/onboarding');" : "router.replace('/(tabs)/dashboard');"}
        })
        .catch((error) => {
          Alert.alert('Google Auth Error', error.message);
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [response]);
`;

  if (filePath.includes('signup')) {
    code = code.replace(
      "const { migrateDataToNewAccount } = useGlobalHealth();",
      "const { migrateDataToNewAccount } = useGlobalHealth();\n" + hookCode
    );
  } else {
    code = code.replace(
      "const [isLoading, setIsLoading] = useState(false);",
      "const [isLoading, setIsLoading] = useState(false);\n" + hookCode
    );
  }

  // Update Google button
  code = code.replace(
    /onPress=\{\(\) => handleOAuth\('Google'\)\}/,
    "onPress={() => promptAsync()}"
  );

  fs.writeFileSync(filePath, code);
};

addGoogleAuth('app/auth/signup.tsx');
addGoogleAuth('app/auth/login.tsx');

console.log('Google Auth Integrated!');
