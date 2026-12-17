const { domainToASCII, domainToUnicode } = require("node:url");
const { parse } = require("tldts");
const protectedBrands = require("../data/protectedBrands");

const confusableCharacters = {
    "а": "a",
    "е": "e",
    "о": "o",
    "р": "p",
    "с": "c",
    "у": "y",
    "х": "x",
    "і": "i",
    "ј": "j",
    "к": "k",
    "м": "m",
    "т": "t",
    "в": "b",
    "н": "h",

    "α": "a",
    "ο": "o",
    "ρ": "p",
    "ι": "i",
    "κ": "k",
    "ν": "v",
    "τ": "t",
    "χ": "x",

    "0": "o",
    "1": "l",
    "3": "e",
    "5": "s"
};

// Перетворює схожі символи на відповідні латинські.
function createSkeleton(value) {
    return [...value.toLowerCase()]
        .map(character => confusableCharacters[character] || character)
        .join("");
}

// Відстань Дамерау — Левенштейна.
// Враховує вставлення, видалення, заміну та перестановку
// двох сусідніх символів.
function calculateDistance(first, second) {
    const rows = first.length + 1;
    const columns = second.length + 1;

    const matrix = Array.from(
        { length: rows },
        () => Array(columns).fill(0)
    );

    for (let i = 0; i < rows; i++) {
        matrix[i][0] = i;
    }

    for (let j = 0; j < columns; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i < rows; i++) {
        for (let j = 1; j < columns; j++) {
            const cost = first[i - 1] === second[j - 1] ? 0 : 1;

            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );

            // Перестановка двох сусідніх символів.
            if (
                i > 1 &&
                j > 1 &&
                first[i - 1] === second[j - 2] &&
                first[i - 2] === second[j - 1]
            ) {
                matrix[i][j] = Math.min(
                    matrix[i][j],
                    matrix[i - 2][j - 2] + 1
                );
            }
        }
    }

    return matrix[rows - 1][columns - 1];
}
function calculateSimilarity(first, second) {
    if (first === second) return 100;
    if (!first.length || !second.length) return 0;

    const matchDistance = Math.max(
        Math.floor(Math.max(first.length, second.length) / 2) - 1,
        0
    );

    const firstMatches = Array(first.length).fill(false);
    const secondMatches = Array(second.length).fill(false);

    let matches = 0;
    let transpositions = 0;

    for (let i = 0; i < first.length; i++) {
        const start = Math.max(0, i - matchDistance);
        const end = Math.min(i + matchDistance + 1, second.length);

        for (let j = start; j < end; j++) {
            if (secondMatches[j] || first[i] !== second[j]) {
                continue;
            }

            firstMatches[i] = true;
            secondMatches[j] = true;
            matches++;
            break;
        }
    }

    if (matches === 0) return 0;

    let k = 0;

    for (let i = 0; i < first.length; i++) {
        if (!firstMatches[i]) continue;

        while (!secondMatches[k]) k++;

        if (first[i] !== second[k]) {
            transpositions++;
        }

        k++;
    }

    transpositions /= 2;

    const jaro = (
        matches / first.length +
        matches / second.length +
        (matches - transpositions) / matches
    ) / 3;

    let prefix = 0;

    for (
        let i = 0;
        i < Math.min(first.length, second.length, 4);
        i++
    ) {
        if (first[i] !== second[i]) break;
        prefix++;
    }

    const winkler = jaro + prefix * 0.1 * (1 - jaro);

    return Math.round(winkler * 100);
}

function checkDomainSpoofing(inputUrl) {
    try {
        const parsedUrl = inputUrl instanceof URL
            ? inputUrl
            : new URL(inputUrl);

        const hostname = parsedUrl.hostname.toLowerCase();

        const asciiHostname = domainToASCII(hostname);

        if (!asciiHostname) {
            return {
                status: "error",
                detected: false,
                riskPoints: 0,
                error: "Не вдалося перетворити домен у формат ASCII"
            };
        }

        const domainInfo = parse(asciiHostname);

        // IP-адреси не перевіряємо на схожість із брендами.
        if (domainInfo.isIp || !domainInfo.domainWithoutSuffix) {
            return {
                status: "not_applicable",
                detected: false,
                riskPoints: 0,
                hostname
            };
        }

        const registeredDomain = domainInfo.domain;
        const domainLabel = domainInfo.domainWithoutSuffix;

        // Отримуємо Unicode-представлення домену.
        const unicodeHostname = domainToUnicode(asciiHostname);
        const unicodeLabel = domainToUnicode(domainLabel);

        // Нормалізуємо символи для пошуку підмін.
        const skeleton = createSkeleton(unicodeLabel);

        const hasUnicodeCharacters = /[^\x00-\x7F]/.test(unicodeLabel);

        let bestMatch = null;

for (const brand of protectedBrands) {
    const isOfficialDomain = brand.domains.includes(registeredDomain);

    // Офіційний домен бренду не вважаємо підозрілим.
    if (isOfficialDomain) {
        continue;
    }

    const brandLabel = createSkeleton(brand.label);

    // Перевірка 1: Unicode / homoglyph.
    if (
        skeleton === brandLabel &&
        unicodeLabel !== brand.label
    ) {
        bestMatch = {
            brand,
            matchType: hasUnicodeCharacters
                ? "homoglyph"
                : "lookalike_character",
            distance: 0,
            similarity: 100,
            riskPoints: hasUnicodeCharacters ? 35 : 25
        };

        break;
    }

    // Перевірка 2: точна назва бренду, але інший домен.
    if (skeleton === brandLabel) {
        bestMatch = {
            brand,
            matchType: "different_tld",
            distance: 0,
            similarity: 100,
            riskPoints: 25
        };

        break;
    }

    // Перевірка 3: назва бренду є окремою частиною домену.
    // Наприклад: paypal-login-security.com
    const domainParts = skeleton.split("-");

    if (domainParts.includes(brandLabel)) {
        const candidate = {
            brand,
            matchType: "brand_in_domain",
            distance: 0,
            similarity: 100,
            riskPoints: 25
        };

        if (
            !bestMatch ||
            candidate.similarity > (bestMatch.similarity ?? 0)
        ) {
            bestMatch = candidate;
        }

        continue;
    }

    // Перевірка 4: схожість написання (typosquatting).
    const distance = calculateDistance(skeleton, brandLabel);
    const similarity = calculateSimilarity(skeleton, brandLabel);

    // Для довших назв допускаємо трохи більше відмінностей.
    const maxDistance =
        brandLabel.length >= 12 ? 3 :
        brandLabel.length >= 8 ? 2 : 1;

    // Відсіюємо слабкі збіги за відсотком схожості.
    if (
        distance > 0 &&
        distance <= maxDistance &&
        similarity >= 85
    ) {
        const candidate = {
            brand,
            matchType: "typosquatting",
            distance,
            similarity,
            riskPoints: distance === 1 ? 20 : 25
        };

        if (
            !bestMatch ||
            candidate.similarity > (bestMatch.similarity ?? 0) ||
            (
                candidate.similarity === bestMatch.similarity &&
                candidate.riskPoints > bestMatch.riskPoints
            )
        ) {
            bestMatch = candidate;
        }
    }
}

        if (!bestMatch) {
            return {
                status: "checked",
                detected: false,
                riskPoints: 0,
                hostname,
                registeredDomain,
                unicodeHostname,
                isIdn: hasUnicodeCharacters,
                reason: "Підозрілої схожості з відомими брендами не виявлено"
            };
        }

        const reasons = {
            homoglyph:
                "Виявлено Unicode-символи, схожі на символи назви відомого бренду",

            lookalike_character:
                "Виявлено символи, які можуть імітувати літери назви відомого бренду",

            different_tld:
                "Виявлено назву відомого бренду з іншим доменним розширенням",

            typosquatting:
                "Виявлено підозрілу схожість написання домену з назвою відомого бренду",
            brand_in_domain:
            "Назву відомого бренду виявлено всередині складеного доменного імені",
        };

        return {
            status: "checked",
            detected: true,
            riskPoints: bestMatch.riskPoints,

            hostname,
            registeredDomain,
            unicodeHostname,
            isIdn: hasUnicodeCharacters,

            matchedBrand: bestMatch.brand.name,
            officialDomains: bestMatch.brand.domains,

            matchType: bestMatch.matchType,
            similarity: bestMatch.similarity ?? 100,
            similarityDistance: bestMatch.distance,

            reason: reasons[bestMatch.matchType]
        };

    } catch (error) {
        return {
            status: "error",
            detected: false,
            riskPoints: 0,
            error: error.message
        };
    }
}

module.exports = checkDomainSpoofing;
