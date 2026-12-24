
import {
    LayoutDashboard,
    History,
    ChartNoAxesCombined,
    ShieldCheck
} from "lucide-react";

function Sidebar({ activePage, navigate }) {
    const navigation = [
        {
            id: "dashboard",
            label: "Головна",
            path: "/",
            icon: <LayoutDashboard size={20} />
        },
        {
            id: "history",
            label: "Історія сканувань",
            path: "/history",
            icon: <History size={20} />
        },
        {
            id: "statistics",
            label: "Статистика",
            path: "/statistics",
            icon: <ChartNoAxesCombined size={20} />
        }
    ];

    return (
        <aside className="sidebar">

            <div className="brand">
                <div className="brand-icon">
                    <ShieldCheck size={27} strokeWidth={2} />
                </div>

                <div>
                    <h2>Phishing Detector</h2>
                    <span>Security platform</span>
                </div>
            </div>

            <div className="sidebar-section">
                <p className="sidebar-heading">МЕНЮ</p>

                <nav className="sidebar-nav">
                    {navigation.map(item => (
                        <button
                            key={item.id}
                            className={
                                activePage === item.id
                                    ? "nav-item active"
                                    : "nav-item"
                            }
                            onClick={() => navigate(item.path)}
                        >
                            <span className="nav-icon">
                                {item.icon}
                            </span>

                            {item.label}
                        </button>
                    ))}
                </nav>
            </div>

            <div className="sidebar-bottom">
                <div className="sidebar-version">
                    Phishing Detector v1.0
                </div>
            </div>

        </aside>
    );
}

export default Sidebar;
