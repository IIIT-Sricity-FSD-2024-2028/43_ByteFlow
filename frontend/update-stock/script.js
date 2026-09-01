document.addEventListener('DOMContentLoaded', async function() {
    console.log('Update Stock page loaded');
    const resourceSelect = document.getElementById('resourceSelect');
    const currentStockInput = document.getElementById('currentStock');
    const newStockInput = document.getElementById('newStock');
    const stockForm = document.getElementById('stockForm');

    let allResources = [];

    async function loadResources() {
        try {
            const resources = await api.getResources();
            allResources = resources || [];
            
            // Populate dropdown
            resourceSelect.innerHTML = '<option value="" disabled selected>Select a resource</option>' + 
                allResources.map(r => `<option value="${r.id}">${r.name} (${r.type})</option>`).join('');
        } catch (error) {
            console.error('Failed to load resources:', error);
            await dialog.error('Failed to load resources. Please refresh the page.', { title: 'Error' });
        }
    }

    resourceSelect.addEventListener('change', (e) => {
        const selectedId = e.target.value;
        const resource = allResources.find(r => r.id == selectedId);
        if (resource) {
            currentStockInput.value = `${resource.quantity} ${resource.unit}`;
            newStockInput.value = resource.quantity;
        }
    });

    stockForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const selectedId = resourceSelect.value;
        const newQuantity = parseInt(newStockInput.value);
        
        if (!selectedId) {
            await dialog.warning('Please select a resource', { title: 'Required' });
            return;
        }

        const resource = allResources.find(r => r.id == selectedId);
        if (!resource) return;

        try {
            const status = newQuantity <= resource.threshold ? 'low' : 'good';
            await api.updateResource(selectedId, {
                quantity: newQuantity,
                status: status
            });
            
            await dialog.success('Stock updated successfully!', { title: 'Success' });
            window.location.href = '../resource-management/index.html';
        } catch (error) {
            console.error('Failed to update stock:', error);
            await dialog.error('Failed to update stock. Please try again.', { title: 'Error' });
        }
    });

    loadResources();
});
