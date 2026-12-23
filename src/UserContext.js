// src/UserContext.js
import React, { createContext, useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase-config";

export const UserContext = createContext();

const USER_STORAGE_KEY = "user";
const EMPTY_USER = { uid: null, email: null, displayName: null, company: null };

const readStoredUser = () => {
  const localData = localStorage.getItem(USER_STORAGE_KEY);
  if (!localData) return EMPTY_USER;
  try {
    return JSON.parse(localData);
  } catch (error) {
    console.error("Perfil guardado ilegible, se descarta:", error);
    return EMPTY_USER;
  }
};

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);

  useEffect(() => {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  }, [user]);

  // El perfil guardado no prueba que haya sesión: si Firebase ya no la tiene
  // (o es de otra cuenta), se descarta y PrivateRoute lleva al login.
  useEffect(
    () =>
      onAuthStateChanged(auth, (authUser) => {
        setUser((prev) =>
          prev?.uid && prev.uid !== authUser?.uid ? EMPTY_USER : prev
        );
      }),
    []
  );

  return (
    <UserContext.Provider value={{ user, setUser }}>
      {children}
    </UserContext.Provider>
  );
};
