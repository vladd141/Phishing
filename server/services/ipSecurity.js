
const dns = require("node:dns").promises;
const net = require("node:net");

// =====================================================
// 1. ЗАБОРОНЕНІ IP-ДІАПАЗОНИ
// =====================================================

const blockedIpv4 = new net.BlockList();
const blockedIpv6 = new net.BlockList();

const blockedIpv4Cidrs = [
    "0.0.0.0/8",
    "10.0.0.0/8",
    "100.64.0.0/10",
    "127.0.0.0/8",
    "169.254.0.0/16",
    "172.16.0.0/12",
    "192.0.0.0/24",
    "192.0.2.0/24",
    "192.88.99.0/24",
    "192.168.0.0/16",
    "198.18.0.0/15",
    "198.51.100.0/24",
    "203.0.113.0/24",
    "224.0.0.0/4",
    "240.0.0.0/4"
];

const blockedIpv6Cidrs = [
    "::/128",
    "::1/128",
    "::ffff:0:0/96",
    "64:ff9b::/96",
    "100::/64",
    "2001::/23",
    "2001:db8::/32",
    "2002::/16",
    "3fff::/20",
    "fc00::/7",
    "fe80::/10",
    "ff00::/8"
];

// Додаємо IPv4-діапазони.
for (const cidr of blockedIpv4Cidrs) {
    const [address, prefix] = cidr.split("/");

    blockedIpv4.addSubnet(
        address,
        Number(prefix),
        "ipv4"
    );
}

// Додаємо IPv6-діапазони.
for (const cidr of blockedIpv6Cidrs) {
    const [address, prefix] = cidr.split("/");

    blockedIpv6.addSubnet(
        address,
        Number(prefix),
        "ipv6"
    );
}

// Дозволений глобальний IPv6-діапазон.
const globalIpv6 = new net.BlockList();

globalIpv6.addSubnet("2000::", 3, "ipv6");


// =====================================================
// 2. НОРМАЛІЗАЦІЯ IP
// =====================================================

function normalizeIpAddress(address) {
    const normalized = address.toLowerCase();

    // IPv4-mapped IPv6.
    const mappedIpv4 = normalized.match(
        /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/
    );

    return mappedIpv4
        ? mappedIpv4[1]
        : normalized;
}


// =====================================================
// 3. ПЕРЕВІРКА ПУБЛІЧНОСТІ IP
// =====================================================

function isPublicIp(address) {
    const normalizedAddress = normalizeIpAddress(address);

    const family = net.isIP(normalizedAddress);

    if (!family) {
        return false;
    }

    // IPv4.
    if (family === 4) {
        return !blockedIpv4.check(
            normalizedAddress,
            "ipv4"
        );
    }

    // IPv6.
    if (family === 6) {

        if (
            blockedIpv6.check(
                normalizedAddress,
                "ipv6"
            )
        ) {
            return false;
        }

        // Дозволяємо тільки глобальний IPv6.
        return globalIpv6.check(
            normalizedAddress,
            "ipv6"
        );
    }

    return false;
}


// =====================================================
// 4. ПЕРЕВІРКА ЛОКАЛЬНИХ ДОМЕНІВ
// =====================================================

function isLocalHostname(hostname) {
    const normalizedHostname = hostname
        .replace(/^\[|\]$/g, "")
        .replace(/\.$/, "")
        .toLowerCase();

    return (
        normalizedHostname === "localhost" ||
        normalizedHostname.endsWith(".localhost") ||
        normalizedHostname.endsWith(".local") ||
        normalizedHostname.endsWith(".internal")
    );
}


// =====================================================
// 5. DNS З ТАЙМАУТОМ
// =====================================================

async function resolveHostname(hostname, timeoutMs = 5000) {
    let timer;

    try {
        return await Promise.race([
            dns.lookup(hostname, {
                all: true,
                verbatim: true
            }),

            new Promise((_, reject) => {
                timer = setTimeout(() => {
                    const error = new Error(
                        "Перевищено час DNS-запиту"
                    );

                    error.code = "DNS_TIMEOUT";

                    reject(error);
                }, timeoutMs);
            })
        ]);

    } finally {
        clearTimeout(timer);
    }
}


// =====================================================
// 6. ОТРИМАННЯ ПУБЛІЧНОЇ IP-АДРЕСИ
// =====================================================

async function resolvePublicAddress(hostname) {

    hostname = hostname
        .replace(/^\[|\]$/g, "")
        .replace(/\.$/, "")
        .toLowerCase();

    // Блокуємо локальні домени.
    if (isLocalHostname(hostname)) {
        throw new Error(
            "Локальні домени не дозволені"
        );
    }

    const family = net.isIP(hostname);

    // Якщо передано безпосередньо IP.
    if (family) {

        if (!isPublicIp(hostname)) {
            throw new Error(
                "IP-адреса не є публічною"
            );
        }

        const address = normalizeIpAddress(hostname);

        return {
            address,
            family: net.isIP(address)
        };
    }

    // Отримуємо всі IP домену.
    const addresses = await resolveHostname(hostname);

    const checkedAddresses = addresses.map(item => {
        const address = normalizeIpAddress(item.address);

        return {
            address,
            family: net.isIP(address),
            isPublic: isPublicIp(address)
        };
    });

    console.log("========== PUBLIC IP CHECK ==========");
    console.table(checkedAddresses);

    // Якщо хоча б одна адреса небезпечна,
    // блокуємо весь домен.
    if (
        checkedAddresses.length === 0 ||
        checkedAddresses.some(item => !item.isPublic)
    ) {
        throw new Error(
            "Домен повертає непублічну або недозволену IP-адресу"
        );
    }

    // Повертаємо першу перевірену адресу.
    return {
        address: checkedAddresses[0].address,
        family: checkedAddresses[0].family
    };
}


// =====================================================
// 7. ЕКСПОРТ
// =====================================================

module.exports = {
    normalizeIpAddress,
    isPublicIp,
    isLocalHostname,
    resolveHostname,
    resolvePublicAddress
};
