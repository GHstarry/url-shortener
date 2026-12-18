// lightweight user agent parsing for click analytics (no external dependency)

function parseUserAgent(ua = ''){
    let browser = 'Other';
    if(/Edg\//.test(ua)) browser = 'Edge';
    else if(/OPR\/|Opera/.test(ua)) browser = 'Opera';
    else if(/Firefox\//.test(ua)) browser = 'Firefox';
    else if(/Chrome\//.test(ua)) browser = 'Chrome';
    else if(/Safari\//.test(ua)) browser = 'Safari';
    else if(/curl\//i.test(ua)) browser = 'curl';

    let os = 'Other';
    if(/Windows/.test(ua)) os = 'Windows';
    else if(/Android/.test(ua)) os = 'Android';
    else if(/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
    else if(/Mac OS X/.test(ua)) os = 'macOS';
    else if(/Linux/.test(ua)) os = 'Linux';

    let deviceType = 'desktop';
    if(/iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))) deviceType = 'tablet';
    else if(/Mobi|iPhone|iPod/.test(ua)) deviceType = 'mobile';

    return { browser, os, deviceType };
}

module.exports = { parseUserAgent };
