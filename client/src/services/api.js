const API_URL = import.meta.env.VITE_API_URL;

async function apiFetch(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Помилка запиту до сервера");
    }

    return data;
}

export const authApi = {
    register: (username, email, password) =>
        apiFetch("/auth/register", {
            method: "POST",
            body: JSON.stringify({ username, email, password })
        }),

    login: (email, password) =>
        apiFetch("/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
        }),

    logout: () =>
        apiFetch("/auth/logout", {
            method: "POST"
        }),

    getCurrentUser: () =>
        apiFetch("/auth/me")
};

export default apiFetch;