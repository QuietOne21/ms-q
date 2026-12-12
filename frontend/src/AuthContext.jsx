import { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken, clearToken } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(Boolean(getToken()));

    useEffect(() => {
        if (!getToken()) return;

        apiFetch('/auth/me')
            .then(setUser)
            .catch(() => clearToken())
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        const onExpired = () => setUser(null);
        window.addEventListener('ms_q:unauthorized', onExpired);
        return () => window.removeEventListener('ms_q:unauthorized', onExpired);
    }, [])

    async function login(email, password) {
        const { access_token } = await apiFetch('/auth/login', {
            method: 'POST',
            body: { email, password },
        });

        setToken(access_token);
        try {
            const me = await apiFetch('/auth/me');
            setUser(me);
            return me;
        } catch (err) {
            clearToken();
            throw err;
        }
    }

    async function register(fullName, email, password, inviteCode) {
        const path = inviteCode ? '/auth/register/res-admin' : '/auth/register';
        await apiFetch(path, {
            method: 'POST',
            body: {
                full_name: fullName,
                email,
                password,
                ...(inviteCode ? {invite_code: inviteCode } : {}),
            },
        });
        return login(email, password);
    }

    function logout() {
        clearToken();
        setUser(null);
    }

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);