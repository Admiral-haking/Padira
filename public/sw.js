self.addEventListener('push', event => {
    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch {
        try {
            const text = event.data ? event.data.text() : '{}';
            data = JSON.parse(text);
        } catch (e) {
            console.error('Push payload parsing failed:', e);
            data = {};
        }
    }

    const notificationOptions = {
        body: data.body || 'Notification',
        icon: data.iconUrl || '/icon.png',
        image: data.imageUrl,
        data: {
            ackToken: data.ackToken,
            linkUrl: data.linkUrl,
            leftBtnUrl: data.leftBtnUrl,
            rightBtnUrl: data.rightBtnUrl
        },
        actions: []
    };

    if (data.leftBtnText && data.leftBtnUrl) {
        notificationOptions.actions.push({
            action: 'btn1',
            title: data.leftBtnText
        });
    }

    if (data.rightBtnText && data.rightBtnUrl) {
        notificationOptions.actions.push({
            action: 'btn2',
            title: data.rightBtnText
        });
    }

    event.waitUntil(
        self.registration.showNotification(
            data.title || 'Push Notification',
            notificationOptions
        ).then(() => {
            // Delivery acknowledgement only (NO action)
            if (!data.ackToken) return;

            return fetch('https://gateway.ghasedak.me/Notification/api/v1/WebPush/Delivery', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ackToken: data.ackToken })
            }).catch(err => console.error('Delivery report failed:', err));
        })
    );
});

self.addEventListener('notificationclick', event => {
    event.notification.close();

    const data = event.notification.data;

    let action;
    let targetUrl;

    // Notification body click
    if (!event.action) {
        action = 2; // ClientAction.Click
        targetUrl = data.linkUrl;
    }
    // Left button
    else if (event.action === 'btn1') {
        action = 3; // ClientAction.ClickBtn1
        targetUrl = data.leftBtnUrl;
    }
    // Right button
    else if (event.action === 'btn2') {
        action = 4; // ClientAction.ClickBtn2
        targetUrl = data.rightBtnUrl;
    }

    event.waitUntil(
        Promise.all([
            (data.ackToken && action)
                ? fetch('https://gateway.ghasedak.me/Notification/api/v1/WebPush/ClientAction', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ackToken: data.ackToken,
                        action: action
                    })
                }).catch(err => console.error('Action report failed:', err))
                : Promise.resolve(),

            targetUrl
                ? clients.openWindow(targetUrl)
                : Promise.resolve()
        ])
    );
});
