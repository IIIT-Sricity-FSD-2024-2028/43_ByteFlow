// ==================== BASIC JAVASCRIPT - NO FRAMEWORKS ====================

// Crop emojis mapping
const cropEmojis = {
    'Wheat': '🌾', 'Rice': '🍚', 'Corn': '🌽', 'Tomatoes': '🍅',
    'Cotton': '🧵', 'Sugarcane': '🎋', 'Potatoes': '🥔', 'Onions': '🧅'
};

// Function to load crops from API
async function loadCrops() {
    const container = document.getElementById('crop-list');
    if (!container) return;

    try {
        const crops = await api.getCrops();
        
        if (!crops || crops.length === 0) {
            container.innerHTML = '<div class="crop-item"><div class="crop-name">No crops found</div><div class="crop-details">Add a new crop to get started</div></div>';
            return;
        }

        container.innerHTML = crops.map(crop => {
            const emoji = cropEmojis[crop.name] || '🌱';
            const statusText = crop.status === 'harvested' ? '✓ Done' : `${crop.health || 85}%`;
            return `
                <div class="crop-item">
                    <div class="crop-name">${emoji} ${crop.name}</div>
                    <div class="crop-details">${crop.area || 0} acres - ${crop.status || 'Growing'}</div>
                    <div class="crop-progress">${statusText}</div>
                    <div class="clear"></div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Failed to load crops:', error);
        container.innerHTML = '<div class="crop-item"><div class="crop-name">Failed to load crops</div></div>';
    }
}

// Function to display current date
function displayCurrentDate() {
    var dateElement = document.getElementById('current-date');
    if (dateElement) {
        var today = new Date();
        var options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        var formattedDate = today.toLocaleDateString('en-US', options);
        dateElement.innerHTML = formattedDate;
        
        var attendanceDateElement = document.getElementById('attendance-date');
        if (attendanceDateElement) {
            attendanceDateElement.innerHTML = formattedDate;
        }
    }
}

// Function to show alert messages
function showAlert(message) {
    dialog.info(message, { title: 'Notice' });
}

// Function to load expense/revenue data from backend
async function loadFinanceData() {
    try {
        const summary = await api.getFinanceSummary();
        
        if (summary && summary.data) {
            const finance = summary.data;
            
            if (finance.expenses) {
                document.getElementById('expense-labour').innerHTML = '₹' + (finance.expenses.labour || 45000).toLocaleString('en-IN');
                document.getElementById('expense-fertilizer').innerHTML = '₹' + (finance.expenses.fertilizer || 22000).toLocaleString('en-IN');
                document.getElementById('expense-equipment').innerHTML = '₹' + (finance.expenses.equipment || 18000).toLocaleString('en-IN');
                document.getElementById('expense-seeds').innerHTML = '₹' + (finance.expenses.seeds || 15000).toLocaleString('en-IN');
                document.getElementById('expense-water').innerHTML = '₹' + (finance.expenses.water || 8000).toLocaleString('en-IN');
                document.getElementById('expense-others').innerHTML = '₹' + (finance.expenses.others || 12000).toLocaleString('en-IN');
            }
            
            if (finance.revenue) {
                document.getElementById('revenue-amount').innerHTML = '₹' + finance.revenue.toLocaleString('en-IN');
            }
            
            if (finance.netIncome !== undefined) {
                document.getElementById('net-income').innerHTML = '₹' + finance.netIncome.toLocaleString('en-IN');
            } else {
                calculateNetIncome();
            }
        }
    } catch (error) {
        console.log('Using default finance data');
    }
}

// Function to update expenses (keeps manual input, saves to backend)
async function updateExpenses() {
    var labour = await dialog.prompt("Enter Labour Wages:", document.getElementById('expense-labour').innerHTML.replace('₹', '').replace(/,/g, '') || "45000", { title: 'Labour Wages' });
    var fertilizer = await dialog.prompt("Enter Fertilizer Cost:", document.getElementById('expense-fertilizer').innerHTML.replace('₹', '').replace(/,/g, '') || "22000", { title: 'Fertilizer Cost' });
    var equipment = await dialog.prompt("Enter Equipment Cost:", document.getElementById('expense-equipment').innerHTML.replace('₹', '').replace(/,/g, '') || "18000", { title: 'Equipment Cost' });
    var seeds = await dialog.prompt("Enter Seeds Cost:", document.getElementById('expense-seeds').innerHTML.replace('₹', '').replace(/,/g, '') || "15000", { title: 'Seeds Cost' });
    var water = await dialog.prompt("Enter Water/Irrigation Cost:", document.getElementById('expense-water').innerHTML.replace('₹', '').replace(/,/g, '') || "8000", { title: 'Water/Irrigation Cost' });
    var others = await dialog.prompt("Enter Other Expenses:", document.getElementById('expense-others').innerHTML.replace('₹', '').replace(/,/g, '') || "12000", { title: 'Other Expenses' });
    
    if (labour !== null && !isNaN(parseFloat(labour))) {
        document.getElementById('expense-labour').innerHTML = '₹' + parseFloat(labour).toLocaleString('en-IN');
    }
    if (fertilizer !== null && !isNaN(parseFloat(fertilizer))) {
        document.getElementById('expense-fertilizer').innerHTML = '₹' + parseFloat(fertilizer).toLocaleString('en-IN');
    }
    if (equipment !== null && !isNaN(parseFloat(equipment))) {
        document.getElementById('expense-equipment').innerHTML = '₹' + parseFloat(equipment).toLocaleString('en-IN');
    }
    if (seeds !== null && !isNaN(parseFloat(seeds))) {
        document.getElementById('expense-seeds').innerHTML = '₹' + parseFloat(seeds).toLocaleString('en-IN');
    }
    if (water !== null && !isNaN(parseFloat(water))) {
        document.getElementById('expense-water').innerHTML = '₹' + parseFloat(water).toLocaleString('en-IN');
    }
    if (others !== null && !isNaN(parseFloat(others))) {
        document.getElementById('expense-others').innerHTML = '₹' + parseFloat(others).toLocaleString('en-IN');
    }
    
    try {
        await api.saveFinance({
            expenses: {
                labour: parseFloat(labour) || 45000,
                fertilizer: parseFloat(fertilizer) || 22000,
                equipment: parseFloat(equipment) || 18000,
                seeds: parseFloat(seeds) || 15000,
                water: parseFloat(water) || 8000,
                others: parseFloat(others) || 12000
            }
        });
    } catch (e) {
        console.log('Could not save to backend');
    }
    
    calculateNetIncome();
    dialog.success("Expenses updated successfully!", { title: 'Success' });
}

// Function to calculate net income
function calculateNetIncome() {
    var labour = parseFloat(document.getElementById('expense-labour').innerHTML.replace('₹', '').replace(/,/g, '')) || 0;
    var fertilizer = parseFloat(document.getElementById('expense-fertilizer').innerHTML.replace('₹', '').replace(/,/g, '')) || 0;
    var equipment = parseFloat(document.getElementById('expense-equipment').innerHTML.replace('₹', '').replace(/,/g, '')) || 0;
    var seeds = parseFloat(document.getElementById('expense-seeds').innerHTML.replace('₹', '').replace(/,/g, '')) || 0;
    var water = parseFloat(document.getElementById('expense-water').innerHTML.replace('₹', '').replace(/,/g, '')) || 0;
    var others = parseFloat(document.getElementById('expense-others').innerHTML.replace('₹', '').replace(/,/g, '')) || 0;
    
    var totalExpenses = labour + fertilizer + equipment + seeds + water + others;
    var revenue = parseFloat(document.getElementById('revenue-amount').innerHTML.replace('₹', '').replace(/,/g, '')) || 244000;
    var netIncome = revenue - totalExpenses;
    
    document.getElementById('net-income').innerHTML = '₹' + netIncome.toLocaleString('en-IN');
}

// Function to load workers from API
async function loadWorkers() {
    const attendanceList = document.getElementById('attendance-list');
    if (!attendanceList) return;

    try {
        const users = await api.getUsers();
        const workers = users.filter(u => u.role === 'Worker');
        
        if (!workers || workers.length === 0) {
            attendanceList.innerHTML = '<li>No workers found</li>';
            return;
        }
        
        var currentTime = new Date();
        var hours = currentTime.getHours();
        var minutes = currentTime.getMinutes();
        var timeString = hours + 'h ' + (minutes > 0 ? minutes + 'm' : '');
        
        attendanceList.innerHTML = '';
        for (var i = 0; i < workers.length; i++) {
            var li = document.createElement('li');
            li.innerHTML = (workers[i].name || workers[i].firstName + ' ' + workers[i].lastName) + ' <span class="status-present">Present · ' + timeString + '</span>';
            attendanceList.appendChild(li);
        }
    } catch (error) {
        console.error('Failed to load workers:', error);
    }
}

// Function to toggle attendance (simulate marking attendance)
var attendanceMarked = false;
async function toggleAttendance() {
    var attendanceList = document.getElementById('attendance-list');
    if (!attendanceMarked) {
        await loadWorkers();
        
        attendanceMarked = true;
        showAlert("Attendance marked for today!");
    } else {
        showAlert("Attendance already marked for today. Come back tomorrow!");
    }
}

// Function to update stats dynamically from API
async function updateFarmStats() {
    try {
        const [users, crops] = await Promise.all([
            api.getUsers(),
            api.getCrops()
        ]);
        
        const workers = users.filter(u => u.role === 'Worker');
        const totalArea = crops.reduce((sum, c) => sum + (c.area || 0), 0);
        
        document.getElementById('worker-count').textContent = workers.length;
        document.getElementById('crop-count').textContent = crops.length;
        document.getElementById('area-count').textContent = totalArea;
    } catch (error) {
        console.log('Using default farm stats');
    }
}

// Function to add interactive hover effects
function addHoverEffects() {
    var buttons = document.getElementsByTagName('button');
    for (var i = 0; i < buttons.length; i++) {
        buttons[i].addEventListener('mouseenter', function(e) {
            this.style.transform = 'translateY(-2px)';
            this.style.transition = 'all 0.2s ease';
        });
        buttons[i].addEventListener('mouseleave', function(e) {
            this.style.transform = 'translateY(0)';
        });
    }
}

// Function to display crop progress alerts
function checkCropProgress() {
    var crops = document.getElementsByClassName('crop-progress');
    for (var i = 0; i < crops.length; i++) {
        var progress = crops[i].innerHTML;
        if (progress.indexOf('%') > -1) {
            var percent = parseInt(progress);
            if (percent >= 90) {
                console.log("Crop is ready for harvest!");
            }
        }
    }
}

// Function to initialize all interactive elements
async function initializeApp() {
    displayCurrentDate();
    await Promise.all([
        updateFarmStats(),
        loadFinanceData(),
        loadCrops(),
        loadWorkers()
    ]);
    addHoverEffects();
    checkCropProgress();
    
    var featureBoxes = document.getElementsByClassName('feature-box');
    for (var i = 0; i < featureBoxes.length; i++) {
        featureBoxes[i].addEventListener('click', function(e) {
            var title = this.getElementsByTagName('h3')[0].innerHTML;
            showAlert('Feature: ' + title + '\nLearn more about this feature in the full dashboard!');
        });
    }
    
    var roleCards = document.getElementsByClassName('role-card');
    for (var i = 0; i < roleCards.length; i++) {
        roleCards[i].addEventListener('click', function(e) {
            var title = this.getElementsByTagName('h3')[0].innerHTML;
            showAlert('Role: ' + title + '\nSwitch to this role view in the full application!');
        });
    }
}

// Function to handle window resize (basic responsive behavior)
function handleResize() {
    var container = document.querySelector('.container');
    if (window.innerWidth < 768) {
        if (container) {
            container.style.width = '95%';
        }
    } else {
        if (container) {
            container.style.width = '1100px';
        }
    }
}

// Load all functions when page is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        initializeApp();
        handleResize();
        window.addEventListener('resize', handleResize);
    });
} else {
    initializeApp();
    handleResize();
    window.addEventListener('resize', handleResize);
}

// Function to update revenue (keeps manual input, saves to backend)
async function updateRevenue() {
    var currentRevenue = document.getElementById('revenue-amount').innerHTML.replace('₹', '').replace(/,/g, '') || "244000";
    var newRevenue = await dialog.prompt("Enter total revenue for this month:", currentRevenue, { title: 'Update Revenue' });
    if (newRevenue !== null && !isNaN(parseFloat(newRevenue))) {
        document.getElementById('revenue-amount').innerHTML = '₹' + parseFloat(newRevenue).toLocaleString('en-IN');
        
        try {
            await api.saveFinance({ revenue: parseFloat(newRevenue) });
        } catch (e) {
            console.log('Could not save to backend');
        }
        
        calculateNetIncome();
        dialog.success("Revenue updated successfully!", { title: 'Success' });
    }
}

// Add revenue update functionality
var revenueBox = document.querySelector('.revenue-box');
if (revenueBox) {
    revenueBox.addEventListener('dblclick', function() {
        updateRevenue();
    });
}