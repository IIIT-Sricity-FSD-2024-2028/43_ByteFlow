document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const backToListBtn = document.getElementById('backToListBtn');

  function goBack() {
    window.location.href = '../../index.html';
  }

  backBtn.addEventListener('click', goBack);
  backToListBtn.addEventListener('click', goBack);

  // Load task data from URL params
  const params = new URLSearchParams(window.location.search);
  const taskId = params.get('id') || '1';

  const taskData = {
    '1': {
      title: 'Plow Field A',
      priority: 'high',
      priorityLabel: 'HIGH',
      status: 'in-progress',
      statusLabel: 'In Progress',
      desc: 'Prepare the western section of Field A for sowing spring crops. Ensure soil depth of 15-20cm.',
      deadline: '6:00 PM',
      location: 'Field A, West Section',
      equipment: ['Tractor', 'Disc Plow'],
      progress: 50
    },
    '2': {
      title: 'Irrigate Field B',
      priority: 'medium',
      priorityLabel: 'MEDIUM',
      status: 'pending',
      statusLabel: 'Pending',
      desc: 'Set up drip irrigation for Field B. Check water pressure and ensure even coverage across all rows.',
      deadline: '8:00 PM',
      location: 'Field B, North Section',
      equipment: ['Drip Lines', 'Water Pump'],
      progress: 0
    }
  };

  const task = taskData[taskId] || taskData['1'];

  document.getElementById('taskTitle').textContent = task.title;
  document.getElementById('taskPriority').textContent = task.priorityLabel;
  document.getElementById('taskPriority').className = 'priority-badge ' + task.priority;
  document.getElementById('taskStatus').textContent = task.statusLabel;
  document.getElementById('taskStatus').className = 'status-badge ' + task.status;
  document.getElementById('taskDesc').textContent = task.desc;
  document.getElementById('taskDeadline').textContent = task.deadline;
  document.getElementById('taskLocation').textContent = task.location;
  document.getElementById('taskProgress').style.width = task.progress + '%';
  document.getElementById('taskProgressText').textContent = task.progress + '% complete';

  const equipContainer = document.getElementById('taskEquipment');
  equipContainer.innerHTML = '';
  task.equipment.forEach(function(item) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = item;
    equipContainer.appendChild(chip);
  });

  document.title = task.title + ' - Details';
});
