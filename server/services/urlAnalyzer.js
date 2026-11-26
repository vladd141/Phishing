const net = require("net");

function analyzeUrl(inputUrl) {
    const url = new URL(inputUrl);

    const hostname = url.hostname.toLowerCase();
    const features = [];

    let riskScore = 0;

    // 1. Перевірка використання HTTP замість HTTPS
    if (url.protocol === "http:") {
        riskScore += 10;

        features.push({
            feature: "HTTP protocol",
            detected: true,
            riskPoints: 10,
            description: "Посилання використовує HTTP замість HTTPS"
        });
    }

    // 2. Перевірка, чи є IP-адреса замість домену
    const isIpAddress = net.isIP(hostname) !== 0;

    if (isIpAddress) {
        riskScore += 20;

        features.push({
            feature: "IP address",
            detected: true,
            riskPoints: 20,
            description: "Замість доменного імені використовується IP-адреса"
        });
    }

    // 3. Перевірка кількості піддоменів
    const subdomainCount = isIpAddress
        ? 0
        : hostname.split(".").length - 2;

    if (subdomainCount >= 3) {
        riskScore += 15;

        features.push({
            feature: "Many subdomains",
            detected: true,
            riskPoints: 15,
            description: "Виявлено велику кількість піддоменів"
        });
    }

    // 4. Перевірка довжини URL
    if (inputUrl.length > 100) {
        riskScore += 5;

        features.push({
            feature: "Long URL",
            detected: true,
            riskPoints: 5,
            description: "Посилання має незвично велику довжину"
        });
    }

    // 5. Перевірка підозрілих символів
    if (inputUrl.includes("@") || inputUrl.includes("%")) {
        riskScore += 10;

        features.push({
            feature: "Suspicious characters",
            detected: true,
            riskPoints: 10,
            description: "В URL присутні символи @ або %"
        });
    }

    // 6. Перевірка підозрілих слів
    const suspiciousWords = [
        "login",
        "verify",
        "account",
        "secure",
        "update",
        "password",
        "bank"
    ];

    const containsSuspiciousWord = suspiciousWords.some(word =>
        inputUrl.toLowerCase().includes(word)
    );

    if (containsSuspiciousWord) {
        riskScore += 10;

        features.push({
            feature: "Suspicious keywords",
            detected: true,
            riskPoints: 10,
            description: "В URL знайдено слова, які часто використовуються у фішингових посиланнях"
        });
    }

    // Обмежуємо оцінку значенням від 0 до 100
    riskScore = Math.min(riskScore, 100);

    // Визначаємо категорію ризику
    let status;

    if (riskScore < 30) {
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