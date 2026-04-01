// ==================== BASIC JAVASCRIPT - NO FRAMEWORKS ====================

// Function to display current date
function displayCurrentDate() {
    var dateElement = document.getElementById('current-date');
    if (dateElement) {
        var today = new Date();
        var options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        var formattedDate = today.toLocaleDateString('en-US', options);
        dateElement.innerHTML = formattedDate;
        
        // Also update attendance date
        var attendanceDateElement = document.getElementById('attendance-date');
        if (attendanceDateElement) {
            attendanceDateElement.innerHTML = formattedDate;
        }
    }
}

// Function to show alert messages
function showAlert(message) {
    alert(message);
}

// Function to update expenses (demonstrates dynamic data update)
function updateExpenses() {
    var labour = prompt("Enter Labour Wages:", "45000");
    var fertilizer = prompt("Enter Fertilizer Cost:", "22000");
    var equipment = prompt("Enter Equipment Cost:", "18000");
    var seeds = prompt("Enter Seeds Cost:", "15000");
    var water = prompt("Enter Water/Irrigation Cost:", "8000");
    var others = prompt("Enter Other Expenses:", "12000");
    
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
    
    // Recalculate total revenue and net income
    calculateNetIncome();
    showAlert("Expenses updated successfully!");
}

// Function to calculate net income
function calculateNetIncome() {
    var labour = parseFloat(document.getElementById('expense-labour').innerHTML.replace('₹', '').replace(/,/g, ''));
    var fertilizer = parseFloat(document.getElementById('expense-fertilizer').innerHTML.replace('₹', '').replace(/,/g, ''));
    var equipment = parseFloat(document.getElementById('expense-equipment').innerHTML.replace('₹', '').replace(/,/g, ''));
    var seeds = parseFloat(document.getElementById('expense-seeds').innerHTML.replace('₹', '').replace(/,/g, ''));
    var water = parseFloat(document.getElementById('expense-water').innerHTML.replace('₹', '').replace(/,/g, ''));
    var others = parseFloat(document.getElementById('expense-others').innerHTML.replace('₹', '').replace(/,/g, ''));
    
    var totalExpenses = labour + fertilizer + equipment + seeds + water + others;
    var revenue = 244000; // Base revenue
    var netIncome = revenue - totalExpenses;
    
    document.getElementById('net-income').innerHTML = '₹' + netIncome.toLocaleString('en-IN');
}

// Function to toggle attendance (simulate marking attendance)
var attendanceMarked = false;
function toggleAttendance() {
    var attendanceList = document.getElementById('attendance-list');
    if (!attendanceMarked) {
        // Mark all as present with current time
        var currentTime = new Date();
        var hours = currentTime.getHours();
        var minutes = currentTime.getMinutes();
        var timeString = hours + 'h ' + (minutes > 0 ? minutes + 'm' : '');
        
        var workers = [
            'Ramu Pandu',
            'Priya Singh',
            'Amit Gupta',
            'Sunita Devi',
            'Vikram Reddy'
        ];
        
        attendanceList.innerHTML = '';
        for (var i = 0; i < workers.length; i++) {
            var li = document.createElement('li');
            li.innerHTML = workers[i] + ' <span class="status-present">Present · ' + timeString + '</span>';
            attendanceList.appendChild(li);
        }
        
        attendanceMarked = true;
        showAlert("Attendance marked for today! All workers are present.");
    } else {
        showAlert("Attendance already marked for today. Come back tomorrow!");
    }
}

// Function to update stats dynamically
function updateFarmStats() {
    // Simulate updating farm statistics
    var workerCount = document.getElementById('worker-count');
    var fieldCount = document.getElementById('field-count');
    var cropCount = document.getElementById('crop-count');
    var areaCount = document.getElementById('area-count');
    
    if (workerCount && fieldCount && cropCount && areaCount) {
        // You can add dynamic updates here
        console.log("Farm stats loaded");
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
function initializeApp() {
    displayCurrentDate();
    updateFarmStats();
    addHoverEffects();
    checkCropProgress();
    
    // Add click handlers for feature boxes
    var featureBoxes = document.getElementsByClassName('feature-box');
    for (var i = 0; i < featureBoxes.length; i++) {
        featureBoxes[i].addEventListener('click', function(e) {
            var title = this.getElementsByTagName('h3')[0].innerHTML;
            showAlert('Feature: ' + title + '\nLearn more about this feature in the full dashboard!');
        });
    }
    
    // Add click handlers for role cards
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

// Additional utility functions
function updateRevenue() {
    var newRevenue = prompt("Enter total revenue for this month:", "244000");
    if (newRevenue !== null && !isNaN(parseFloat(newRevenue))) {
        document.getElementById('revenue-amount').innerHTML = '₹' + parseFloat(newRevenue).toLocaleString('en-IN');
        calculateNetIncome();
        showAlert("Revenue updated successfully!");
    }
}

// Add revenue update functionality
var revenueBox = document.querySelector('.revenue-box');
if (revenueBox) {
    revenueBox.addEventListener('dblclick', function() {
        updateRevenue();
    });
}