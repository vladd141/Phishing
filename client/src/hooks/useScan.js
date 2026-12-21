
import { useState } from "react";
import apiFetch from "../services/api";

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
            const data = await apiFetch("/scans", {
                method: "POST",
                body: JSON.stringify({
                    url: trimmedUrl
                })
            });

            setResult(data.result);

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
