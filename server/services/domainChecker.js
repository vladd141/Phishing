const { parse } = require("tldts");

const IANA_BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json";

const REQUEST_TIMEOUT = 8000;
const BOOTSTRAP_CACHE_TIME = 24 * 60 * 60 * 1000;

// Кешуємо список RDAP-серверів IANA на 24 години.
let bootstrapCache = null;
let bootstrapCacheExpiresAt = 0;


// Формуємо стандартний результат, якщо перевірка недоступна.
function createResult(status, domain, reason) {
    return {
        status,
        domain: domain || null,
        registeredAt: null,
        ageDays: null,
        ageYears: null,
        riskPoints: 0,
        reason
    };
}


// Виконуємо HTTP-запит із тайм-аутом.
async function requestJson(url) {
    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, REQUEST_TIMEOUT);

    try {
        const response = await fetch(url, {
            method: "GET",

            headers: {
                "Accept": "application/rdap+json, application/json",
                "User-Agent": "PhishingDetector/1.0"
            },

            // Не дозволяємо автоматичні перенаправлення.
            redirect: "error",

            signal: controller.signal
        });

        let data = null;

        if (response.ok) {
            data = await response.json();
        }

        return {
            response,
            data
        };

    } finally {
        clearTimeout(timeout);
    }
}


// Отримуємо список RDAP-серверів із IANA.
async function getRdapBootstrap() {

    // Перевіряємо, чи є актуальні дані в кеші.
    if (
        bootstrapCache &&
        Date.now() < bootstrapCacheExpiresAt
    ) {
        return bootstrapCache;
    }

    const { response, data } = await requestJson(
        IANA_BOOTSTRAP_URL
    );

    if (!response.ok) {
        throw new Error(
            `IANA Bootstrap error: HTTP ${response.status}`
        );
    }

    if (!data || !Array.isArray(data.services)) {
        throw new Error("Некоректна відповідь IANA Bootstrap");
    }

    bootstrapCache = data;

    bootstrapCacheExpiresAt =
        Date.now() + BOOTSTRAP_CACHE_TIME;

    return data;
}


// Знаходимо RDAP-сервер для потрібного домену.
function findRdapServers(hostname, services) {

    let bestMatchLength = -1;
    let matchedUrls = [];

    for (const service of services) {

        const [domains, urls] = service;

        if (
            !Array.isArray(domains) ||
            !Array.isArray(urls)
        ) {
            continue;
        }

        for (const entry of domains) {

            const suffix = String(entry).toLowerCase();

            // Перевіряємо, чи домен закінчується
            // на відповідну доменну зону.
            const matches =
                hostname === suffix ||
                hostname.endsWith("." + suffix);

            if (!matches) {
                continue;
            }

            const labelCount = suffix
                .split(".")
                .filter(Boolean)
                .length;

            // Використовуємо найдовший збіг.
            if (labelCount > bestMatchLength) {

                bestMatchLength = labelCount;
                matchedUrls = [...urls];

            } else if (labelCount === bestMatchLength) {

                matchedUrls.push(...urls);
            }
        }
    }

    // Залишаємо лише HTTPS-сервери.
    // Це дозволяє не передавати запити через незахищене HTTP.
    return [...new Set(matchedUrls)].filter(url => {

        try {
            const parsedUrl = new URL(url);

            return (
                parsedUrl.protocol === "https:" &&
                !parsedUrl.username &&
                !parsedUrl.password
            );

        } catch {
            return false;
        }
    });
}


// Отримуємо дату реєстрації з відповіді RDAP.
function getRegistrationDate(rdapData) {

    if (!Array.isArray(rdapData.events)) {
        return null;
    }

    const registrationEvent = rdapData.events.find(event => {

        const action = String(
            event.eventAction || ""
        ).toLowerCase();

        return (
            action === "registration" ||
            action === "registered"
        );
    });

    return registrationEvent?.eventDate || null;
}


// Розраховуємо додаткові бали ризику за віком домену.
function calculateAgeRisk(ageDays) {

    if (ageDays < 30) {
        return 25;
    }

    if (ageDays < 90) {
        return 15;
    }

    if (ageDays < 180) {
        return 10;
    }

    return 0;
}


// Основна функція перевірки віку домену.
async function checkDomainAge(input) {

    try {

        if (
            typeof input !== "string" ||
            !input.trim()
        ) {
            return createResult(
                "invalid",
                null,
                "Не передано адресу домену"
            );
        }

        // Підтримуємо як повний URL, так і звичайний домен.
        const normalizedInput = input.trim();

        const parsedUrl = new URL(
            normalizedInput.includes("://")
                ? normalizedInput
                : `https://${normalizedInput}`
        );

        const hostname = parsedUrl.hostname
            .toLowerCase()
            .replace(/\.$/, "");

        // Визначаємо основний домен.
        const parsedHost = parse(hostname);

        // IP-адреси та домени без реєстраційного домену
        // не можна перевірити цим способом.
        if (
            parsedHost.isIp ||
            !parsedHost.domain
        ) {
            return createResult(
                "unsupported",
                hostname,
                "Для цієї адреси неможливо визначити вік домену"
            );
        }

        const domain = parsedHost.domain;

        console.log("\n========== DOMAIN AGE CHECK ==========");
        console.log("Hostname:", hostname);
        console.log("Main domain:", domain);

        // Отримуємо список RDAP-серверів.
        const bootstrap = await getRdapBootstrap();

        // Знаходимо сервер, який обслуговує цей домен.
        const rdapServers = findRdapServers(
            hostname,
            bootstrap.services
        );

        if (rdapServers.length === 0) {

            return createResult(
                "unavailable",
                domain,
                "Не вдалося знайти доступний HTTPS RDAP-сервер"
            );
        }

        console.log("RDAP servers:", rdapServers);

        let notFound = false;
        let lastError = null;

        // Пробуємо доступні RDAP-сервери.
        for (const baseUrl of rdapServers.slice(0, 3)) {

            try {

                const normalizedBaseUrl = baseUrl.endsWith("/")
                    ? baseUrl
                    : `${baseUrl}/`;

                const rdapUrl = new URL(
                    `domain/${encodeURIComponent(domain)}`,
                    normalizedBaseUrl
                );

                console.log("RDAP request:", rdapUrl.href);

                const { response, data } = await requestJson(
                    rdapUrl.href
                );

                if (response.status === 404) {
                    notFound = true;
                    continue;
                }

                if (!response.ok) {

                    lastError = new Error(
                        `RDAP HTTP ${response.status}`
                    );

                    continue;
                }

                // Отримуємо дату реєстрації.
                const registrationDate = getRegistrationDate(data);

                if (!registrationDate) {

                    lastError = new Error(
                        "RDAP не повернув дату реєстрації"
                    );

                    continue;
                }

                const registeredAt = new Date(registrationDate);

                if (
                    Number.isNaN(registeredAt.getTime()) ||
                    registeredAt.getTime() > Date.now()
                ) {

                    lastError = new Error(
                        "RDAP повернув некоректну дату реєстрації"
                    );

                    continue;
                }

                // Розраховуємо вік домену в днях.
                const ageDays = Math.floor(
                    (Date.now() - registeredAt.getTime()) /
                    (1000 * 60 * 60 * 24)
                );

                // Переводимо в роки.
                const ageYears = Number(
                    (ageDays / 365.25).toFixed(2)
                );

                // Розраховуємо додатковий ризик.
                const riskPoints = calculateAgeRisk(ageDays);

                let reason = "Вік домену не створює додаткового ризику";

                if (riskPoints > 0) {
                    reason = `Домен зареєстрований ${ageDays} днів тому`;
                }

                const result = {
                    status: "checked",
                    domain,
                    registeredAt: registeredAt.toISOString(),
                    ageDays,
                    ageYears,
                    riskPoints,
                    reason
                };

                console.log("DOMAIN RESULT:", result);
                console.log("======================================\n");

                return result;

            } catch (error) {

                lastError = error;

                console.error(
                    "RDAP server error:",
                    error.message
                );
            }
        }

        if (notFound && !lastError) {

            return createResult(
                "not_found",
                domain,
                "RDAP не знайшов реєстраційний запис домену"
            );
        }

        return createResult(
            "unavailable",
            domain,
            lastError
                ? lastError.message
                : "Не вдалося отримати інформацію про домен"
        );

    } catch (error) {

        console.error(
            "Domain checker error:",
            error.message
        );

        return createResult(
            "unavailable",
            null,
            error.message
        );
    }
}


module.exports = checkDomainAge;