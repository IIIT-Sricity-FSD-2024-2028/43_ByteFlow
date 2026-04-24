document.addEventListener('DOMContentLoaded', function() {
    const fertilizerName = sessionStorage.getItem('fertilizerName') || 'Unknown Fertilizer';
    const fertilizerType = sessionStorage.getItem('fertilizerType') || 'general';
    
    const contentDiv = document.querySelector('.application-content');
    if (contentDiv) {
        contentDiv.innerHTML = `
            <div class="fertilizer-header">
                <h2>${fertilizerName} - Application Guide</h2>
                <button class="back-button" onclick="window.history.back()">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M19 12H5M12 19l-7-7 7-7"/>
                    </svg>
                    Back
                </button>
            </div>

            <div class="application-section">
                <h3>Overview</h3>
                <p style="font-size: 15px; color: #4B5563; line-height: 1.6;">
                    Proper application of ${fertilizerName} is essential for maximizing crop yield and minimizing environmental impact. 
                    Follow the guidelines below for optimal results.
                </p>
            </div>

            <div class="application-section">
                <h3>Application Methods</h3>
                <ul>
                    <li><strong>Broadcasting:</strong> Uniformly spreading fertilizer over the entire field surface - suitable for large areas</li>
                    <li><strong>Band Application:</strong> Placing fertilizer in bands near plant rows - efficient for row crops</li>
                    <li><strong>Foliar Spray:</strong> Dissolving in water and spraying on leaves - quick absorption for micronutrients</li>
                    <li><strong>Fertigation:</strong> Applying through irrigation systems - precise nutrient delivery</li>
                    <li><strong>Spot Application:</strong> Applying to specific areas - useful for patches with deficiencies</li>
                </ul>
            </div>

            <div class="application-section">
                <h3>Best Timing</h3>
                <div class="timing-grid">
                    <div class="timing-card">
                        <h4>Pre-Sowing</h4>
                        <p>Apply 7-10 days before sowing for basal nutrition</p>
                    </div>
                    <div class="timing-card">
                        <h4>At Sowing</h4>
                        <p>Apply along with seeds for early root development</p>
                    </div>
                    <div class="timing-card">
                        <h4>Top Dressing</h4>
                        <p>Apply during active growth stages for quick uptake</p>
                    </div>
                    <div class="timing-card">
                        <h4>Post-Harvest</h4>
                        <p>Apply to replenish soil nutrients for next crop</p>
                    </div>
                </div>
            </div>

            <div class="application-section">
                <h3>Crop-Specific Guidelines</h3>
                <div class="info-box">
                    <h4>Cereals (Wheat, Rice, Maize)</h4>
                    <ul>
                        <li>Split application - 60% as basal, 40% as top dressing</li>
                        <li>Apply at tillering and panicle initiation stages</li>
                        <li>Avoid application during flowering to prevent lodging</li>
                    </ul>
                </div>
                <div class="info-box">
                    <h4>Vegetables</h4>
                    <ul>
                        <li>Frequent small applications preferred</li>
                        <li>Foliar spray during vegetative growth</li>
                        <li>Reduce dosage in hot weather to prevent burn</li>
                    </ul>
                </div>
                <div class="info-box">
                    <h4>Fruits</h4>
                    <ul>
                        <li>Apply during new growth flush</li>
                        <li>Post-harvest application for tree health</li>
                        <li>Drip fertigation for orchard crops</li>
                    </ul>
                </div>
            </div>

            <div class="application-section">
                <h3>Dosage Guidelines</h3>
                <div class="dosage-calculator">
                    <h4>General Recommendations</h4>
                    <p>
                        Dosage varies based on soil test results, crop type, and growth stage. 
                        Always conduct a soil test before application. The general guidelines are:
                    </p>
                    <ul style="margin-top: 12px;">
                        <li><strong>Nitrogen:</strong> 50-75 kg/ha for cereals, 100-150 kg/ha for vegetables</li>
                        <li><strong>Phosphorus:</strong> 50-60 kg/ha as basal dose</li>
                        <li><strong>Potassium:</strong> 40-50 kg/ha in split doses</li>
                        <li><strong>Micronutrients:</strong> 5-10 kg/ha as foliar spray</li>
                    </ul>
                </div>
            </div>

            <div class="application-section">
                <h3>Storage Guidelines</h3>
                <ul>
                    <li>Store in a cool, dry place away from direct sunlight</li>
                    <li>Keep in original packaging with labels intact</li>
                    <li>Avoid storing with seeds or animal feed</li>
                    <li>Keep away from moisture to prevent caking</li>
                    <li>Secure storage away from children and livestock</li>
                </ul>
            </div>

            <div class="application-section">
                <h3>Safety Precautions</h3>
                <ul>
                    <li>Wear gloves and mask while handling fertilizers</li>
                    <li>Avoid contact with skin and eyes</li>
                    <li>Do not eat, drink, or smoke while applying</li>
                    <li>Wash hands thoroughly after application</li>
                    <li>Clean equipment after use to prevent contamination</li>
                </ul>
            </div>
        `;
    }
});
