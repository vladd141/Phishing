
function Header({ activePage, pageTitle }) {
    return (
        <header className="topbar">
            <div>
                <span className="breadcrumb">
                    WORKSPACE / {activePage.toUpperCase()}
                </span>

                <h2>{pageTitle}</h2>
            </div>
        </header>
    );
}

export default Header;
