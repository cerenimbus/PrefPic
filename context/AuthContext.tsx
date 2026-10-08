  import React, { createContext, useState, useEffect } from "react";
  import {
    readStoredAuthorizationCode,
    persistAuthorizationCode,
  } from "../components/deviceInfo";

  // Define the type for AuthContext
  interface AuthContextType {
    authCode: string | null;
    saveAuthCode: (code: string) => Promise<void>;
  }

  // Create the Auth Context
  export const AuthContext = createContext<AuthContextType | undefined>(undefined);

  // AuthProvider component
  export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [authCode, setAuthCode] = useState<string | null>(null);

    // RHCM 10/02/2026: Load the stored auth code from the normalized storage keys so the app restores the logged-in session after a restart.
    useEffect(() => {
      const loadAuthCode = async () => {
        try {
          const storedCode = await readStoredAuthorizationCode();
          if (storedCode) {
            setAuthCode(storedCode);
          }
        } catch (error) {
          console.error("Error loading auth code:", error);
        }
      };
      loadAuthCode();
    }, []);

    // RHCM 10/02/2026: Persist the auth code to both keys and state so the sign-in and account screens do not diverge on the same session.
    const saveAuthCode = async (code: string) => {
      try {
        await persistAuthorizationCode(code);
        setAuthCode(code);
      } catch (error) {
        console.error("Error saving auth code:", error);
      }
    };

    return (
      <AuthContext.Provider value={{ authCode, saveAuthCode }}>
        {children}
      </AuthContext.Provider>
    );
  };
