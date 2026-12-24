
const net = require("node:net");

function analyzeUrl(inputUrl) {
    const url = new URL(inputUrl);

    const hostname = url.hostname.toLowerCase();
    const normalizedUrl = inputUrl.toLowerCase();

    const features = [];

    let riskScore = 0;

    if (url.protocol === "http:") {
        riskScore += 5;

        features.push({
            feature: "HTTP protocol",
            detected: true,
            riskPoints: 5,
            description: "Посилання використовує HTTP замість HTTPS"
        });
    }


    const isIpAddress = net.isIP(hostname) !== 0;

    if (isIpAddress) {
        riskScore += 15;

        features.push({
            feature: "IP address",
            detected: true,
            riskPoints: 15,
            description: "Замість доменного імені використовується IP-адреса"
        });
    }


    const subdomainCount = isIpAddress
        ? 0
        : hostname.split(".").length - 2;

    if (subdomainCount >= 3) {
        riskScore += 10;

        features.push({
            feature: "Many subdomains",
            detected: true,
            riskPoints: 10,
            description: "Виявлено три або більше субдоменів"
        });
    }

 
    if (inputUrl.length > 100) {
        riskScore += 3;

        features.push({
            feature: "Long URL",
            detected: true,
            riskPoints: 3,
            description: "Посилання має незвично велику довжину"
        });
    }

  
    const hasAtSymbol = inputUrl.includes("@");
    const hasEncodedCharacters = /%[0-9a-f]{2}/i.test(inputUrl);

    if (hasAtSymbol || hasEncodedCharacters) {
        riskScore += 7;

        features.push({
            feature: "Suspicious characters",
            detected: true,
            riskPoints: 7,
            description: "В URL виявлено символ @ або URL-кодування символів"
        });
    }

  
    const suspiciousWords = [
        "login",
        "verify",
        "account",
        "secure",
        "update",
        "password",
        "bank"
    ];

    const foundWords = suspiciousWords.filter(word =>
        normalizedUrl.includes(word)
    );

    if (foundWords.length > 0) {
        const keywordPoints = Math.min(
            foundWords.length * 3,
            10
        );

        riskScore += keywordPoints;

        features.push({
            feature: "Suspicious keywords",
            detected: true,
            riskPoints: keywordPoints,
            description: `Виявлено підозрілі слова: ${foundWords.join(", ")}`
        });
    }

   
    riskScore = Math.min(riskScore, 50);

    let status;

    if (riskScore < 25) {
        status = "safe";
    } else if (riskScore < 70) {
        status = "suspicious";
    } else {
        status = "dangerous";
    }

    return {
        url: inputUrl,
        hostname,
        riskScore,
        status,
        features
    };
}

module.exports = analyzeUrl;
