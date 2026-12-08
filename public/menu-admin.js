
/* Menu management extension.
   Loaded after admin.js so it can replace the original menu() screen. */

window.menu = async function menu() {
  const [items, ingredients] = await Promise.all([
    api('/menu/all'),
    api('/inventory')
  ]);

  const categories = [...new Set(items.map(x => x.category))].sort();

  const ingredientOptions = ingredients.map(i =>
    `<option value="${i.id}">${esc(i.name)} (${esc(i.unit)})</option>`
  ).join('');

  const recipeRow = (selected = '', qty = '') => `
    <div class="recipe-row">
      <select class="recipe-ingredient" required>
        <option value="">Choose ingredient</option>
        ${ingredientOptions}
      </select>
      <input class="recipe-qty" type="number" min="0.001" step="0.001"
        placeholder="Quantity per serving" value="${esc(qty)}" required>
      <button type="button" class="btn sm danger recipe-remove">Remove</button>
    </div>`;

  const tableRows = items.map(m => `
    <tr>
      <td>
        <b>${esc(m.name)}</b>
        <div class="menu-description">${esc(m.description || '')}</div>
      </td>
      <td>${esc(m.category)}</td>
      <td>${money(m.price)}</td>
      <td>${m.servings_left >= 999 ? 'No recipe' : m.servings_left}</td>
      <td><span class="pill ${m.available ? '' : 'out'}">${m.available ? 'Shown' : 'Hidden'}</span></td>
      <td>
        <div class="acts">
          <button class="btn sm" data-edit="${m.id}">Edit</button>
          <button class="btn sm" data-toggle="${m.id}" data-available="${m.available ? 1 : 0}">
            ${m.available ? 'Hide' : 'Show'}
          </button>
          <button class="btn sm danger" data-delete="${m.id}">Delete</button>
        </div>
      </td>
    </tr>
  `).join('');

  $('#page').innerHTML = `
    <div class="menu-admin-head">
      <div>
        <h2 style="font-size:40px">Menu management</h2>
        <p style="color:var(--muted);margin:4px 0 0">
          Add dishes, manage categories, and connect recipes to inventory.
        </p>
      </div>
      <button class="btn primary" id="new-dish">+ Add dish</button>
    </div>

    <section class="box menu-editor" id="menu-editor" hidden>
      <h3 id="menu-form-title">Add a dish</h3>
      <form id="menu-form">
        <input type="hidden" name="id">

        <div class="menu-form-grid">
          <div>
            <label>Dish name</label>
            <input name="name" maxlength="100" required placeholder="e.g. Creamy Chicken Pasta">
          </div>

          <div>
            <label>Category</label>
            <input name="category" maxlength="50" list="menu-categories"
              required placeholder="e.g. Mains">
            <datalist id="menu-categories">
              ${categories.map(c => `<option value="${esc(c)}">`).join('')}
              <option value="Breakfast">
              <option value="Soups">
              <option value="Seafood">
              <option value="Burgers & Sandwiches">
              <option value="Sides">
            </datalist>
          </div>

          <div>
            <label>Price (Rs)</label>
            <input name="price" type="number" min="0" step="1" required>
          </div>

          <div>
            <label>Preparation time (minutes)</label>
            <input name="prep_minutes" type="number" min="1" max="300" value="15" required>
          </div>

          <div class="menu-full">
            <label>Description</label>
            <textarea name="description" maxlength="500" placeholder="Describe the dish..."></textarea>
          </div>

          <div class="menu-full">
            <label>Image URL</label>
            <input name="image" type="url"
              placeholder="https://images.unsplash.com/photo-...">
            <p style="color:var(--muted);font-size:12px;margin:6px 0 10px">
              Use a direct image URL, not a Pinterest, Instagram, or other webpage link.
            </p>

            <div id="image-preview-box" hidden
              style="max-width:360px;border:1px solid var(--line,#ddd);border-radius:10px;padding:10px">
              <img id="image-preview" alt="Dish image preview"
                style="display:block;width:100%;height:190px;object-fit:cover;border-radius:7px">
              <p id="image-preview-status"
                style="font-size:13px;margin:8px 0 0;color:var(--muted)">
                Loading image...
              </p>
            </div>
          </div>
        </div>

        <div class="recipe-heading">
          <div>
            <h3>Recipe and ingredients</h3>
            <p class="menu-help">Enter the quantity of each ingredient used for one serving, in its inventory unit.</p>
          </div>
          <button type="button" class="btn sm" id="add-recipe">+ Ingredient</button>
        </div>

        <div id="recipe-rows"></div>

        <label class="menu-available">
          <input type="checkbox" name="available" checked>
          Show this dish on the public menu
        </label>

        <div class="acts">
          <button class="btn primary" type="submit" id="save-dish">Save dish</button>
          <button class="btn" type="button" id="cancel-edit">Cancel</button>
        </div>
      </form>
    </section>

    <div class="menu-list-head">
      <h3>Existing dishes (${items.length})</h3>
      <span style="color:var(--muted)">A dish with a recipe displays its current possible servings.</span>
    </div>

    <div class="twrap">
      <table>
        <thead><tr>
          <th>Dish</th><th>Category</th><th>Price</th>
          <th>Can make</th><th>Visibility</th><th>Actions</th>
        </tr></thead>
        <tbody>${tableRows || '<tr><td colspan="6">No dishes yet.</td></tr>'}</tbody>
      </table>
    </div>
  `;

  const editor = $('#menu-editor');
  const form = $('#menu-form');
  const recipeRows = $('#recipe-rows');
  const imageInput = form.elements.image;
  const imagePreviewBox = $('#image-preview-box');
  const imagePreview = $('#image-preview');
  const imagePreviewStatus = $('#image-preview-status');

  function updateImagePreview(value) {
    const url = String(value || '').trim();

    imagePreview.onload = null;
    imagePreview.onerror = null;

    if (!url) {
      imagePreview.removeAttribute('src');
      imagePreviewBox.hidden = true;
      return;
    }

    let parsed;

    try {
      parsed = new URL(url);
    } catch {
      imagePreviewBox.hidden = false;
      imagePreview.removeAttribute('src');
      imagePreviewStatus.textContent = 'Please enter a valid image URL.';
      return;
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      imagePreviewBox.hidden = false;
      imagePreview.removeAttribute('src');
      imagePreviewStatus.textContent = 'Image URLs must start with http:// or https://.';
      return;
    }

    imagePreviewBox.hidden = false;
    imagePreviewStatus.textContent = 'Loading image preview...';

    imagePreview.onload = () => {
      imagePreviewStatus.textContent = 'Image loaded successfully.';
      imagePreviewStatus.style.color = 'green';
    };

    imagePreview.onerror = () => {
      imagePreviewStatus.textContent =
        'Could not load this image. Use a direct image URL instead of a webpage link.';
      imagePreviewStatus.style.color = 'crimson';
    };

    imagePreviewStatus.style.color = 'var(--muted)';
    imagePreview.src = url;
  }

  imageInput.addEventListener('input', () => {
    updateImagePreview(imageInput.value);
  });

  function addRecipeRow(inventoryId = '', qty = '') {
    recipeRows.insertAdjacentHTML('beforeend', recipeRow(inventoryId, qty));
    const row = recipeRows.lastElementChild;
    row.querySelector('.recipe-ingredient').value = String(inventoryId || '');
    row.querySelector('.recipe-remove').onclick = () => row.remove();
  }

  function resetForm() {
    form.reset();
    form.elements.id.value = '';
    form.elements.prep_minutes.value = 15;
    form.elements.available.checked = true;
    recipeRows.innerHTML = '';
    updateImagePreview('');
    $('#menu-form-title').textContent = 'Add a dish';
    $('#save-dish').textContent = 'Save dish';
    editor.hidden = true;
  }

  function openNew() {
    resetForm();
    $('#menu-form-title').textContent = 'Add a dish';
    editor.hidden = false;
    addRecipeRow();
    editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $('#new-dish').onclick = openNew;
  $('#cancel-edit').onclick = resetForm;
  $('#add-recipe').onclick = () => addRecipeRow();

  document.querySelectorAll('[data-edit]').forEach(button => {
    button.onclick = () => {
      const item = items.find(x => x.id === Number(button.dataset.edit));
      if (!item) return;

      resetForm();
      form.elements.id.value = item.id;
      form.elements.name.value = item.name;
      form.elements.category.value = item.category;
      form.elements.price.value = item.price;
      form.elements.prep_minutes.value = item.prep_minutes;
      form.elements.description.value = item.description || '';
      form.elements.image.value = item.image || '';
      form.elements.available.checked = !!item.available;

      updateImagePreview(item.image || '');

      $('#menu-form-title').textContent = 'Edit dish';
      $('#save-dish').textContent = 'Update dish';

      item.recipe.forEach(r => addRecipeRow(r.inventory_id, r.qty));

      editor.hidden = false;
      editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });

  document.querySelectorAll('[data-toggle]').forEach(button => {
    button.onclick = async () => {
      const id = Number(button.dataset.toggle);
      const available = button.dataset.available !== '1';

      try {
        await api(`/menu/${id}`, { method: 'PUT', body: { available } });
        toast(available ? 'Dish is now visible.' : 'Dish hidden.');
        menu();
      } catch (e) {
        toast(e.message);
      }
    };
  });

  document.querySelectorAll('[data-delete]').forEach(button => {
    button.onclick = async () => {
      const id = Number(button.dataset.delete);
      const item = items.find(x => x.id === id);

      if (!item || !confirm(`Permanently delete "${item.name}"? If it has past orders, the system will ask you to hide it instead.`)) return;

      try {
        await api(`/menu/${id}`, { method: 'DELETE' });
        toast('Dish deleted.');
        menu();
      } catch (e) {
        toast(e.message);
      }
    };
  });

  form.onsubmit = async event => {
    event.preventDefault();

    const data = new FormData(form);

    const recipe = [...recipeRows.querySelectorAll('.recipe-row')].map(row => ({
      inventory_id: Number(row.querySelector('.recipe-ingredient').value),
      qty: Number(row.querySelector('.recipe-qty').value)
    }));

    if (!recipe.length || recipe.some(r => !r.inventory_id || !(r.qty > 0))) {
      return toast('Add at least one ingredient with a valid quantity.');
    }

    if (new Set(recipe.map(r => r.inventory_id)).size !== recipe.length) {
      return toast('Choose each ingredient only once.');
    }

    const payload = {
      name: String(data.get('name') || '').trim(),
      category: String(data.get('category') || '').trim(),
      price: Number(data.get('price')),
      prep_minutes: Number(data.get('prep_minutes')),
      description: String(data.get('description') || '').trim(),
      image: String(data.get('image') || '').trim(),
      available: form.elements.available.checked,
      recipe
    };

    if (!payload.name || !payload.category || !(payload.price >= 0) ||
        !(payload.prep_minutes > 0)) {
      return toast('Please complete the required fields.');
    }

    const id = Number(data.get('id'));
    const saveButton = $('#save-dish');
    saveButton.disabled = true;

    try {
      await api(id ? `/menu/${id}` : '/menu', {
        method: id ? 'PUT' : 'POST',
        body: payload
      });

      toast(id ? 'Dish updated.' : 'Dish added.');
      menu();
    } catch (e) {
      toast(e.message);
      saveButton.disabled = false;
    }
  };
};
