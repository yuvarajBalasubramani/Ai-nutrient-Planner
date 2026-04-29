document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const form = document.getElementById('nutritionForm');
    const allergyInput = document.getElementById('allergyInput');
    const tagsContainer = document.getElementById('tagsContainer');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = submitBtn.querySelector('.btn-text');
    const spinner = document.getElementById('loadingSpinner');
    const resultsSection = document.getElementById('resultsSection');
    const toast = document.getElementById('toast');

    // State
    let allergies = [];

    // Tag (Allergies) Management
    allergyInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const tagText = allergyInput.value.trim();
            if (tagText && !allergies.includes(tagText.toLowerCase())) {
                allergies.push(tagText.toLowerCase());
                renderTags();
                allergyInput.value = '';
            }
        }
    });

    function renderTags() {
        tagsContainer.innerHTML = '';
        allergies.forEach((tag, index) => {
            const tagEl = document.createElement('div');
            tagEl.className = 'tag-chip';
            tagEl.innerHTML = `
                ${tag}
                <span class="tag-remove" data-index="${index}">×</span>
            `;
            tagsContainer.appendChild(tagEl);
        });

        // Add event listeners to remove buttons
        document.querySelectorAll('.tag-remove').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.dataset.index);
                allergies.splice(index, 1);
                renderTags();
            });
        });
    }

    // Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Hide previous results
        resultsSection.classList.add('hidden');
        
        // Collect data
        const payload = {
            age: parseInt(document.getElementById('age').value),
            gender: document.getElementById('gender').value,
            weight_kg: parseFloat(document.getElementById('weight').value),
            height_cm: parseFloat(document.getElementById('height').value),
            activity_level: document.getElementById('activity_level').value,
            goal: document.getElementById('goal').value,
            diet_type: document.getElementById('diet_type').value,
            allergies: allergies,
            is_athlete: document.getElementById('is_athlete').checked
        };

        // UI Loading State
        submitBtn.disabled = true;
        btnText.textContent = 'Generating Plan...';
        spinner.classList.remove('hidden');

        try {
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to generate meal plan');
            }

            renderResults(data);
        } catch (error) {
            console.error(error);
            showToast(error.message);
        } finally {
            // Restore UI
            submitBtn.disabled = false;
            btnText.textContent = 'Generate Meal Plan';
            spinner.classList.add('hidden');
        }
    });

    // Render Results
    function renderResults(data) {
        // Disclaimer
        const disclaimerText = document.getElementById('disclaimerText');
        disclaimerText.textContent = data.disclaimer || "Disclaimer: This AI-generated plan is for educational purposes only. Please consult a medical professional before starting any new diet.";

        // Stats
        animateValue('bmrValue', 0, data.meta.bmr, 1000);
        animateValue('tdeeValue', 0, data.meta.tdee, 1000);
        animateValue('targetValue', 0, data.meta.target_calories, 1000);

        // Plan Total Calories
        animateValue('planTotalCalories', 0, data.total_calories, 1000);

        // Macros
        setTimeout(() => {
            updateMacroRing('proteinProgress', 'proteinValue', data.total_protein_g, data.total_protein_g * 4, data.total_calories);
            updateMacroRing('carbsProgress', 'carbsValue', data.total_carbs_g, data.total_carbs_g * 4, data.total_calories);
            updateMacroRing('fatsProgress', 'fatsValue', data.total_fats_g, data.total_fats_g * 9, data.total_calories);
        }, 100);

        // Table
        const tbody = document.getElementById('mealTableBody');
        tbody.innerHTML = '';

        data.meals.forEach(meal => {
            const tr = document.createElement('tr');
            
            // Ingredients HTML
            let ingredientsHTML = '<ul class="ingredients-list">';
            meal.ingredients.forEach(ing => {
                ingredientsHTML += `<li><strong>${ing.amount}</strong> ${ing.name} <span style="font-size:0.8em; color:#888;">(${ing.calories} kcal)</span></li>`;
            });
            ingredientsHTML += '</ul>';

            tr.innerHTML = `
                <td><span class="meal-type">${meal.meal_type}</span></td>
                <td>
                    <span class="dish-name">${meal.dish_name}</span>
                    <span class="meal-cals">${meal.total_calories} kcal</span>
                </td>
                <td>${ingredientsHTML}</td>
                <td>
                    <div style="display:flex; flex-direction:column; gap:4px;">
                        <span class="macro-badge p">P: ${meal.protein_g}g</span>
                        <span class="macro-badge c">C: ${meal.carbs_g}g</span>
                        <span class="macro-badge f">F: ${meal.fats_g}g</span>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Recommendations Grid
        const recGrid = document.getElementById('recommendationsGrid');
        recGrid.innerHTML = '';
        
        if (data.supplements_and_foods && data.supplements_and_foods.length > 0) {
            data.supplements_and_foods.forEach(item => {
                const badgeClass = item.type.toLowerCase().includes('supplement') ? 'supplement' : 'food';
                const el = document.createElement('div');
                el.className = 'rec-item';
                el.innerHTML = `
                    <span class="rec-badge ${badgeClass}">${item.type}</span>
                    <h4 class="rec-name">${item.name}</h4>
                    <p class="rec-reason">${item.reason}</p>
                `;
                recGrid.appendChild(el);
            });
            document.getElementById('supplementsContainer').classList.remove('hidden');
        } else {
            document.getElementById('supplementsContainer').classList.add('hidden');
        }

        // Show section and scroll to it
        resultsSection.classList.remove('hidden');
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Number Counter Animation
    function animateValue(id, start, end, duration) {
        if (start === end) return;
        const obj = document.getElementById(id);
        const range = end - start;
        let current = start;
        const increment = end > start ? 1 : -1;
        // Calculate step time
        const stepTime = Math.abs(Math.floor(duration / range));
        // If range is large, do larger steps to finish in duration
        const steps = duration / 20; // 50fps
        const valInc = range / steps;
        
        let counter = 0;
        const timer = setInterval(() => {
            counter++;
            current += valInc;
            if (counter >= steps) {
                current = end;
                clearInterval(timer);
            }
            obj.textContent = Math.round(current);
        }, 20);
    }

    // Circular Progress Animation
    function updateMacroRing(ringId, valueId, grams, caloriesFromMacro, totalCalories) {
        const ring = document.getElementById(ringId);
        const valueBox = document.getElementById(valueId);
        
        let percentage = (caloriesFromMacro / totalCalories) * 100;
        if(isNaN(percentage)) percentage = 0;
        
        const degrees = (percentage / 100) * 360;
        
        valueBox.textContent = `${Math.round(grams)}g`;
        // Use CSS variable to animate
        ring.style.setProperty('--progress', `${degrees}deg`);
        ring.title = `${percentage.toFixed(1)}% of total cals`;
    }

    // Toast Notification
    function showToast(message) {
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 5000);
    }
});
