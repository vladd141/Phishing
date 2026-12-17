
import { useState } from "react";

function useScan() {
    const [url, setUrl] = useState("");
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [historyKey, setHistoryKey] = useState(0);

    const handleScan = async () => {
        const trimmedUrl = url.trim();

        setError("");
        setResult(null);

        if (!trimmedUrl) {
            setError("Введіть URL для перевірки");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("http://localhost:3000/api/scans", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    url: trimmedUrl
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Помилка сервера");
            }

            setResult(data.result);

            // Оновлюємо історію після успішного сканування
            setHistoryKey(prev => prev + 1);

        } catch (err) {
            setError(err.message || "Помилка під час сканування");
        } finally {
            setLoading(false);
        }
    };

    const handleHistoryCleared = () => {
        setHistoryKey(prev => prev + 1);
        setResult(null);
    };

    return {
        url,
        setUrl,
        result,
        loading,
        error,
        historyKey,
        handleScan,
        handleHistoryCleared
    };
}

export default useScan;
