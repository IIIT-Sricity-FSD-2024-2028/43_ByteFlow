document.addEventListener('DOMContentLoaded', function() {
    const backBtn = document.getElementById('backBtn');
    const takeActionBtn = document.getElementById('takeActionBtn');
    const backToListBtn = document.getElementById('backToListBtn');

    const warningData = {
        'heavy-rain': {
            priority: 'HIGH PRIORITY',
            priorityClass: 'high',
            category: 'Weather Alert',
            title: 'Heavy Rain Expected',
            description: 'Heavy rainfall is expected in your region over the next few days. Take necessary precautions to protect your crops and farm infrastructure. Expected rainfall of 45mm may cause waterlogging in low-lying areas.',
            location: 'Your Farm Region',
            duration: 'March 5 - March 7',
            severity: '45mm expected rainfall',
            issued: 'March 4, 2026',
            recommendations: [
                'Secure loose farm equipment and materials',
                'Ensure drainage systems are clear and functional',
                'Delay any planned fertilizer application',
                'Check crop cover and protective structures'
            ]
        },
        'fertilizer-low': {
            priority: 'MEDIUM PRIORITY',
            priorityClass: 'medium',
            category: 'Inventory',
            title: 'Fertilizer Stock Low',
            description: 'Your NPK 10-26-26 fertilizer stock has reached critical levels. Immediate replenishment is recommended to avoid delays in scheduled crop nutrition programs.',
            location: 'Main Storage Unit',
            duration: 'Current - Until Restocked',
            severity: 'Critical level reached',
            issued: 'March 3, 2026',
            recommendations: [
                'Order NPK 10-26-26 from approved suppliers',
                'Check alternative fertilizer options available',
                'Review upcoming fertilizer application schedule',
                'Contact agricultural extension officer for advice'
            ]
        },
        'aphid-risk': {
            priority: 'HIGH PRIORITY',
            priorityClass: 'high',
            category: 'Pest Control',
            title: 'Aphid Infestation Risk',
            description: 'Aphid infestation has been reported in 3 neighboring farms. Conditions are favorable for rapid aphid population growth. Early detection and prevention measures are critical.',
            location: 'Surrounding Farm Areas',
            duration: 'This Week',
            severity: 'High risk - 3 neighboring farms affected',
            issued: 'March 2, 2026',
            recommendations: [
                'Scout fields daily for early aphid detection',
                'Install yellow sticky traps for monitoring',
                'Prepare neem oil or insecticidal soap spray',
                'Avoid excessive nitrogen fertilization'
            ]
        },
        'payment-due': {
            priority: 'MEDIUM PRIORITY',
            priorityClass: 'medium',
            category: 'Financial',
            title: 'Payment Due Soon',
            description: 'Seasonal worker salary payroll payment is due on March 7. Ensure sufficient funds are available to avoid payment delays and maintain good labor relations.',
            location: 'Payroll Account',
            duration: 'Due: March 7',
            severity: 'Payment deadline approaching',
            issued: 'March 1, 2026',
            recommendations: [
                'Verify payroll calculations for accuracy',
                'Ensure sufficient balance in payroll account',
                'Prepare payment distribution schedule',
                'Confirm worker attendance records'
            ]
        }
    };

    const params = new URLSearchParams(window.location.search);
    const warningId = params.get('id') || 'heavy-rain';
    const data = warningData[warningId] || warningData['heavy-rain'];

    const priorityEl = document.getElementById('detailPriority');
    priorityEl.textContent = data.priority;
    priorityEl.className = 'priority-label ' + data.priorityClass;

    document.getElementById('detailCategory').textContent = data.category;
    document.getElementById('detailTitle').textContent = data.title;
    document.getElementById('detailDescription').textContent = data.description;
    document.getElementById('detailLocation').textContent = data.location;
    document.getElementById('detailDuration').textContent = data.duration;
    document.getElementById('detailSeverity').textContent = data.severity;
    document.getElementById('detailIssued').textContent = data.issued;

    const recList = document.getElementById('detailRecommendations');
    recList.innerHTML = '';
    data.recommendations.forEach(rec => {
        const li = document.createElement('li');
        li.textContent = rec;
        recList.appendChild(li);
    });

    document.title = data.title + ' - FarmOps';

    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }

    if (takeActionBtn) {
        takeActionBtn.addEventListener('click', function() {
            window.location.href = '../take-action/index.html?id=' + warningId;
        });
    }

    if (backToListBtn) {
        backToListBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }
});
