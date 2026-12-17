
import ScanHistory from "../components/ScanHistory";

function HistoryPage({ historyKey, onHistoryCleared }) {
    return (
        <section className="placeholder-page">
            <div className="history-card full-history">
                <ScanHistory
                    key={historyKey}
                    onHistoryCleared={onHistoryCleared}
                />
            </div>
        </section>
    );
}

export default HistoryPage;
