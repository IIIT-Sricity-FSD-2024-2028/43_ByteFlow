document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const prevWeek = document.getElementById('prevWeek');
  const nextWeek = document.getElementById('nextWeek');
  const weekLabel = document.getElementById('weekLabel');

  backBtn.addEventListener('click', function() {
    window.location.href = '../index.html';
  });

  let currentWeekOffset = 0;

  function updateWeekLabel() {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + 1 + (currentWeekOffset * 7));
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    weekLabel.textContent = months[startOfWeek.getMonth()] + ' ' + startOfWeek.getDate() + ' - ' +
      months[endOfWeek.getMonth()] + ' ' + endOfWeek.getDate() + ', ' + endOfWeek.getFullYear();
  }

  prevWeek.addEventListener('click', function() { currentWeekOffset--; updateWeekLabel(); });
  nextWeek.addEventListener('click', function() { currentWeekOffset++; updateWeekLabel(); });

  updateWeekLabel();
});
