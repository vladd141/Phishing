import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import { authApi } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    useEffect(() => {
        async function checkAuth() {
            try {
                const data = await authApi.getCurrentUser();
                setUser(data.user);
            } catch {
                setUser(null);
            } finally {
                setAuthLoading(false);
            }
        }

        checkAuth();
    }, []);

    async function login(email, password) {
        const data = await authApi.login(email, password);
        setUser(data.user);
        return data;
    }

    async function register(username, email, password) {
        const data = await authApi.register(
            username,
            email,
            password
        );

        setUser(data.user);
        return data;
    }

    async function logout() {
        await authApi.logout();
        setUser(null);
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                authLoading,
                isAuthenticated: Boolean(user),
                login,
                register,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}