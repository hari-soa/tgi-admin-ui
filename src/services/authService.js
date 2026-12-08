import { callOperation, setAuthToken } from "./api";

export const getCurrentUserProfile = async () => {
  const data = await callOperation("getAuthenticatedUser");
  return data.user;
};

export const loginUser = async (email, matricule) => {
  const loginResult = await callOperation("login", {
    body: { email, matricule },
  });

  setAuthToken(loginResult.token);
  const completeProfile = await getCurrentUserProfile();
  return { ...loginResult, user: completeProfile };
};

export const logoutUser = () => {
  setAuthToken(null);
};
