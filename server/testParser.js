
require("dotenv").config();

const { parseHtml } = require("./services/htmlParser");
const { analyzePageContent } = require("./services/geminiService");

const html = `
<!DOCTYPE html>
<html>
<head>
    <title>Secure Bank Account</title>
    <meta name="description" content="Verify your bank account immediately">
</head>
<body>
    <h1>Your account has been temporarily suspended!</h1>

    <p>
        We detected suspicious activity.
        Verify your identity immediately to restore access.
    </p>

    <form action="https://example.com/verify" method="POST">
        <input type="email" name="email" required>
        <input type="password" name="password" required>
        <button type="submit">Verify Account</button>
    </form>
</body>
</html>
`;

async function test() {
    try {
        console.log("=== HTML PARSER ===");

        const pageData = parseHtml(
            html,
            "https://secure-bank.example"
        );

        console.log(JSON.stringify(pageData, null, 2));

        console.log("\n=== GEMINI ANALYSIS ===");

        const result = await analyzePageContent(pageData);

        console.log(JSON.stringify(result, null, 2));

    } catch (error) {
        console.error("TEST ERROR:", error.message);
    }
}

test();
