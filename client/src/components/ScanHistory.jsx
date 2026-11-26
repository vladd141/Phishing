
import { useState, useEffect } from "react";

function ScanHistory() {
    const [scans, setScans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectedScan, setSelectedScan] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState("");

    // Отримання історії сканувань
    async function fetchScans() {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                "http://localhost:3000/api/scans"
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Помилка отримання історії");
            }

            setScans(data.scans);

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }

    // Отримання деталей конкретного сканування
    async function fetchScanDetails(id) {
        try {
            setDetailsLoading(true);
            setDetailsError("");
            setSelectedScan(null);

            const response = await fetch(
                `http://localhost:3000/api/scans/${id}`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Помилка отримання деталей");
            }

            setSelectedScan(data);

        } catch (error) {
            setDetailsError(error.message);
        } finally {
            setDetailsLoading(false);
        }
    }

    // Завантаження історії при відкритті компонента
    useEffect(() => {
        fetchScans();
    }, []);

    function getStatusText(status) {
        const statuses = {
            safe: "Низький ризик",
            suspicious: "Підозріле посилання",
            dangerous: "Високий ризик"
        };

        return statuses[status] || "Невідомий статус";
    }

    function getStatusColor(status) {
        const colors = {
            safe: "#16a34a",
            suspicious: "#d97706",
            dangerous: "#dc2626"
        };

        return colors[status] || "#64748b";
    }

    return (
        <section style={{
            marginTop: "40px",
            padding: "25px",
            border: "1px solid #ddd",
            borderRadius: "12px"
        }}>

            {/* Заголовок історії */}
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
            }}>
                <h2>Історія сканувань</h2>

                <button
                    onClick={fetchScans}
                    disabled={loading}
                    style={{
                        padding: "10px 16px",
                        cursor: loading ? "wait" : "pointer"
                    }}
                >
                    Оновити
                </button>
            </div>

            {loading && <p>Завантаження історії...</p>}

            {error && (
                <p style={{ color: "red" }}>{error}</p>
            )}

            {!loading && !error && scans.length === 0 && (
                <p>Історія сканувань поки порожня.</p>
            )}

            {/* Таблиця історії */}
            {!loading && !error && scans.length > 0 && (
                <div style={{ overflowX: "auto" }}>
                    <table style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        marginTop: "20px"
                    }}>
                        <thead>
                            <tr>
                                <th style={cellStyle}>ID</th>
                                <th style={cellStyle}>URL</th>
                                <th style={cellStyle}>Ризик</th>
                                <th style={cellStyle}>Статус</th>
                                <th style={cellStyle}>Дата</th>
                                <th style={cellStyle}>Дія</th>
                            </tr>
                        </thead>

                        <tbody>
                            {scans.map((scan) => (
                                <tr key={scan.id}>
                                    <td style={cellStyle}>
                                        {scan.id}
                                    </td>

                                    <td style={{
                                        ...cellStyle,
                                        maxWidth: "220px",
                                        overflowWrap: "anywhere"
                                    }}>
                                        {scan.url}
                                    </td>

                                    <td style={cellStyle}>
                                        {scan.risk_score}/100
                                    </td>

                                    <td style={{
                                        ...cellStyle,
                                        color: getStatusColor(scan.status),
                                        fontWeight: "bold"
                                    }}>
                                        {getStatusText(scan.status)}
                                    </td>

                                    <td style={cellStyle}>
                                        {new Date(
                                            scan.created_at
                                        ).toLocaleString("uk-UA")}
                                    </td>

                                    <td style={cellStyle}>
                                        <button
                                            onClick={() =>
                                                fetchScanDetails(scan.id)
                                            }
                                            style={{
                                                padding: "8px 12px",
                                                background: "#2563eb",
                                                color: "white",
                                                border: "none",
                                                borderRadius: "6px",
                                                cursor: "pointer"
                                            }}
                                        >
                                            Деталі
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Завантаження деталей */}
            {detailsLoading && (
                <p style={{ marginTop: "25px" }}>
                    Завантаження деталей сканування...
                </p>
            )}

            {detailsError && (
                <p style={{
                    color: "red",
                    marginTop: "25px"
                }}>
                    {detailsError}
                </p>
            )}

            {/* Детальна інформація */}
            {selectedScan && (
                <section style={{
                    marginTop: "30px",
                    padding: "20px",
                    border: "1px solid #ddd",
                    borderRadius: "10px"
                }}>
                    <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px"
                    }}>
                        <h2>Деталі сканування №{selectedScan.scan.id}</h2>

                        <button
                            onClick={() => setSelectedScan(null)}
                            style={{
                                padding: "8px 12px",
                                cursor: "pointer"
                            }}
                        >
                            Закрити
                        </button>
                    </div>

                    <p>
                        <strong>URL:</strong> {selectedScan.scan.url}
                    </p>

                    <p>
                        <strong>Оцінка ризику:</strong>{" "}
                        {selectedScan.scan.risk_score}/100
                    </p>

                    <p>
                        <strong>Статус:</strong>{" "}
                        <span style={{
                            color: getStatusColor(selectedScan.scan.status),
                            fontWeight: "bold"
                        }}>
                            {getStatusText(selectedScan.scan.status)}
                        </span>
                    </p>

                    <p>
                        <strong>Дата:</strong>{" "}
                        {new Date(
                            selectedScan.scan.created_at
                        ).toLocaleString("uk-UA")}
                    </p>

                    <h3>Виявлені ознаки</h3>

                    {selectedScan.details.length === 0 ? (
                        <p>
                            Під час аналізу підозрілих ознак не виявлено.
                        </p>
                    ) : (
                        <ul>
                            {selectedScan.details.map((detail, index) => (
                                <li key={index} style={{
                                    marginBottom: "15px"
                                }}>
                                    <strong>{detail.feature}</strong>
                                    {" — "}
                                    {detail.risk_points > 0
                                        ? `+${detail.risk_points} балів`
                                        : "0 балів"}

                                    <br />

                                    {detail.description}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}
        </section>
    );
}

const cellStyle = {
    padding: "12px",
    borderBottom: "1px solid #ddd",
    textAlign: "left"
};

export default ScanHistory;
