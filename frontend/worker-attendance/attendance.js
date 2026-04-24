const attendanceData = [
  { date: "2026-03-04", status: "present", hours: 8, inTime: "8:00 AM", outTime: "5:00 PM" },
  { date: "2026-03-03", status: "present", hours: 8, inTime: "8:15 AM", outTime: "5:15 PM" },
  { date: "2026-03-02", status: "absent", hours: 0, inTime: "-", outTime: "-" },
  { date: "2026-03-01", status: "present", hours: 8, inTime: "8:00 AM", outTime: "5:00 PM" }
];

let currentFilter = "all";

function renderRecords(filter = "all") {
  const recordsList = document.getElementById("recordsList");
  const filteredData = filter === "all" 
    ? attendanceData 
    : attendanceData.filter(r => r.status === filter);
  
  recordsList.innerHTML = filteredData.map(record => `
    <div class="record-item ${record.status}">
      <div class="record-icon">
        ${record.status === "present" 
          ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
          : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
        }
      </div>
      <div class="record-details">
        <span class="record-date">${record.date}</span>
        <span class="record-info">${record.hours}h • ${record.inTime} - ${record.outTime}</span>
      </div>
      <span class="record-badge ${record.status}">${record.status === "present" ? "Present" : "Absent"}</span>
    </div>
  `).join("");
}

function updateSummary() {
  const present = attendanceData.filter(r => r.status === "present").length;
  const absent = attendanceData.filter(r => r.status === "absent").length;
  const totalHours = attendanceData.reduce((sum, r) => sum + r.hours, 0);
  
  document.getElementById("presentCount").textContent = present;
  document.getElementById("absentCount").textContent = absent;
  document.getElementById("totalHours").textContent = totalHours;
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add("show"), 10);
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

document.querySelectorAll(".filter-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".filter-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    renderRecords(tab.dataset.filter);
  });
});

document.getElementById("leaveModal");
const applyLeaveBtn = document.querySelector(".apply-leave-btn");
const closeModal = document.getElementById("closeModal");
const cancelBtn = document.getElementById("cancelBtn");
const modal = document.getElementById("leaveModal");
const submitLeave = document.getElementById("submitLeave");

if (applyLeaveBtn && modal) {
  applyLeaveBtn.addEventListener("click", (e) => {
    e.preventDefault();
    modal.classList.add("active");
  });
  
  closeModal?.addEventListener("click", () => modal.classList.remove("active"));
  cancelBtn?.addEventListener("click", () => modal.classList.remove("active"));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("active");
  });
  
  submitLeave?.addEventListener("click", () => {
    const leaveType = document.getElementById("leaveType").value;
    const startDate = document.getElementById("startDate").value;
    const endDate = document.getElementById("endDate").value;
    const reason = document.getElementById("leaveReason").value;
    
    if (!leaveType || !startDate || !endDate || !reason) {
      showToast("Please fill in all fields");
      return;
    }
    
    showToast("Leave request submitted successfully!");
    modal.classList.remove("active");
    document.getElementById("leaveType").value = "";
    document.getElementById("startDate").value = "";
    document.getElementById("endDate").value = "";
    document.getElementById("leaveReason").value = "";
  });
}

renderRecords();
updateSummary();
