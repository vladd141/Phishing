const API_URL = import.meta.env.VITE_API_URL;

async function apiFetch(endpoint, options = {}) {
    let response;

    try {
        response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                ...options.headers
            }
        });
    } catch (error) {
        throw new Error("Не вдалося з'єднатися із сервером. Спробуйте пізніше.");
    }

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
        throw new Error("Сервер тимчасово недоступний. Спробуйте пізніше.");
    }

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