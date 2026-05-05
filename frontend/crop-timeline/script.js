// Crop Timeline Page JavaScript

// Sample crop data - In production, this would come from API
const cropsData = [
    {
        id: 1,
        name: "Wheat",
        status: "Growing",
        sowingDate: "2026-01-15",
        irrigationDates: ["2026-01-25", "2026-02-10", "2026-02-25", "2026-03-10"],
        weedingDates: ["2026-02-05", "2026-03-01"],
        harvestingDate: "2026-04-20"
    },
    {
        id: 2,
        name: "Rice",
        status: "Planted",
        sowingDate: "2026-02-01",
        irrigationDates: ["2026-02-10", "2026-02-20", "2026-03-05", "2026-03-20", "2026-04-05"],
        weedingDates: ["2026-02-25", "2026-03-15"],
        harvestingDate: "2026-05-15"
    },
    {
        id: 3,
        name: "Corn",
        status: "Ready to Harvest",
        sowingDate: "2025-11-10",
        irrigationDates: ["2025-11-20", "2025-12-05", "2025-12-20", "2026-01-10"],
        weedingDates: ["2025-12-01", "2026-01-05"],
        harvestingDate: "2026-03-10"
    },
    {
        id: 4,
        name: "Soybean",
        status: "Growing",
        sowingDate: "2026-02-15",
        irrigationDates: ["2026-02-25", "2026-03-10", "2026-03-25"],
        weedingDates: ["2026-03-05"],
        harvestingDate: "2026-05-30"
    },
    {
        id: 5,
        name: "Tomato",
        status: "Flowering",
        sowingDate: "2026-01-20",
        irrigationDates: ["2026-01-30", "2026-02-10", "2026-02-20", "2026-03-02", "2026-03-12"],
        weedingDates: ["2026-02-05", "2026-02-25"],
        harvestingDate: "2026-04-15"
    },
    {
        id: 6,
        name: "Potato",
        status: "Growing",
        sowingDate: "2026-01-05",
        irrigationDates: ["2026-01-15", "2026-01-30", "2026-02-15", "2026-03-01"],
        weedingDates: ["2026-01-25", "2026-02-20"],
        harvestingDate: "2026-04-10"
    }
];

let selectedCropId = null;

// Initialize page
document.addEventListener('DOMContentLoaded', function() {
    loadCropBoxes();
    setupEventListeners();
});

// Load crop boxes
function loadCropBoxes() {
    const cropBoxesContainer = document.getElementById('cropBoxes');
    
    if (!cropsData || cropsData.length === 0) {
        cropBoxesContainer.innerHTML = '<div class="loading">No crops found</div>';
        return;
    }

    cropBoxesContainer.innerHTML = cropsData.map(crop => `
        <div class="crop-box" data-crop-id="${crop.id}" onclick="selectCrop(${crop.id})">
            <p class="crop-name">${crop.name}</p>
            <p class="crop-status">${crop.status}</p>
        </div>
    `).join('');
}

// Setup event listeners
function setupEventListeners() {
    document.getElementById('closeTimeline').addEventListener('click', function() {
        hideTimeline();
    });
}

// Select crop and show timeline
function selectCrop(cropId) {
    selectedCropId = cropId;
    const crop = cropsData.find(c => c.id === cropId);
    
    if (!crop) return;

    // Update active state on crop boxes
    document.querySelectorAll('.crop-box').forEach(box => {
        box.classList.remove('active');
        if (parseInt(box.dataset.cropId) === cropId) {
            box.classList.add('active');
        }
    });

    // Show timeline
    showTimeline(crop);
}

// Show timeline for selected crop
function showTimeline(crop) {
    const timelineDisplay = document.getElementById('timelineDisplay');
    const emptyState = document.getElementById('emptyState');
    
    // Update crop name
    document.getElementById('timelineCropName').textContent = crop.name;
    
    // Update sowing date
    document.getElementById('sowingDate').textContent = formatDate(crop.sowingDate);
    
    // Update irrigation dates
    const irrigationContainer = document.getElementById('irrigationDates');
    irrigationContainer.innerHTML = crop.irrigationDates.map(date => `
        <div class="timeline-date-item">
            <span class="date-badge">${formatDate(date)}</span>
            <span>Irrigation needed</span>
        </div>
    `).join('');
    
    // Update weeding dates
    const weedingContainer = document.getElementById('weedingDates');
    weedingContainer.innerHTML = crop.weedingDates.map(date => `
        <div class="timeline-date-item">
            <span class="date-badge">${formatDate(date)}</span>
            <span>Weeding scheduled</span>
        </div>
    `).join('');
    
    // Update harvesting date
    document.getElementById('harvestingDate').textContent = formatDate(crop.harvestingDate);
    
    // Show timeline, hide empty state
    timelineDisplay.style.display = 'block';
    emptyState.style.display = 'none';
}

// Hide timeline
function hideTimeline() {
    const timelineDisplay = document.getElementById('timelineDisplay');
    const emptyState = document.getElementById('emptyState');
    
    timelineDisplay.style.display = 'none';
    emptyState.style.display = 'block';
    
    // Remove active state from crop boxes
    document.querySelectorAll('.crop-box').forEach(box => {
        box.classList.remove('active');
    });
    
    selectedCropId = null;
}

// Format date for display
function formatDate(dateString) {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-US', options);
}

// In production, you would fetch crops from API
async function fetchCropsFromAPI() {
    try {
        // const response = await ApiClient.getCrops();
        // return response.data;
        return cropsData; // Using sample data for now
    } catch (error) {
        console.error('Error fetching crops:', error);
        return [];
    }
}
