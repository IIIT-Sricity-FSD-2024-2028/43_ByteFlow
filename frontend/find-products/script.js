document.addEventListener('DOMContentLoaded', async function() {
    console.log('Find Products page loaded');
    const productsGrid = document.getElementById('productsGrid');
    const searchInput = document.querySelector('.search-bar input');

    let allProducts = [];

    const getIcon = (type) => {
        switch(type.toLowerCase()) {
            case 'fertilizer': return '🧪';
            case 'pesticide': return '💊';
            case 'seeds': return '🌱';
            default: return '📦';
        }
    };

    const getPrice = (name) => {
        // Generic prices for the prototype since they aren't in the DB
        if (name.includes('Urea')) return '₹300/bag';
        if (name.includes('DAP')) return '₹1350/bag';
        if (name.includes('Seeds')) return '₹500/kg';
        if (name.includes('Imidacloprid')) return '₹450/L';
        if (name.includes('Glyphosate')) return '₹250/L';
        return '₹100/unit';
    };

    async function loadProducts() {
        try {
            const products = await api.getResources();
            allProducts = products || [];
            renderProducts(allProducts);
        } catch (error) {
            console.error('Failed to load products:', error);
            productsGrid.innerHTML = '<div class="error">Failed to load products. Please try again.</div>';
        }
    }

    function renderProducts(products) {
        if (products.length === 0) {
            productsGrid.innerHTML = '<div class="no-results">No products found matching your search.</div>';
            return;
        }

        productsGrid.innerHTML = products.map(product => `
            <div class="product-card">
                <div class="product-icon">${getIcon(product.type)}</div>
                <h3>${product.name}</h3>
                <p>${product.type.charAt(0).toUpperCase() + product.type.slice(1)}</p>
                <span class="price">${getPrice(product.name)}</span>
                <button class="btn btn-primary" onclick="addToCart(${product.id}, '${product.name.replace(/'/g, "\\'")}')">Add to Cart</button>
            </div>
        `).join('');
    }

    window.addToCart = function(id, name) {
        // Mock add to cart for now
        await dialog.success(`Added ${name} to cart!`, { title: 'Added' });
    };

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const filtered = allProducts.filter(p => 
            p.name.toLowerCase().includes(query) || 
            p.type.toLowerCase().includes(query)
        );
        renderProducts(filtered);
    });

    loadProducts();
});
