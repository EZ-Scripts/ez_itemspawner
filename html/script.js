// Change path here for image folder
const imagePath = "nui://vorp_inventory/html/img/items/";
const placeholderImage = "nui://vorp_inventory/html/img/items/placeholder.png";

let items = [];
let openFirst = true;
let players = [];
let selectedItems = {};

const itemsPerPage = 150; // Limit items per page for performance
let currentPage = 1;
let filteredItems = [];

const nextButton = document.getElementById('next-button');
const deselectAll = document.getElementById('deselect-all-button');
const modal = document.getElementById('preview-modal');
const previewList = document.getElementById('preview-list');
const playerSearch = document.getElementById('player-search');
const playerDropdown = document.getElementById('player-dropdown');
let selectedPlayerId = 'self';
let selectedPlayerName = 'Yourself';
const spawnButton = document.getElementById('spawn-button');
const closeModal = document.getElementById('close-modal');
const searchInput = document.getElementById('search');
const grid = document.getElementById('item-grid');
const paginationContainer = document.getElementById('pagination');
const emptyState = document.getElementById('empty-state');
const selectedCountLabel = document.getElementById('selected-count');

playerSearch.value = selectedPlayerName;

window.addEventListener('message', function(event) {
    if (event.data.type === 'show') {
        if (openFirst) {
            selectedItems = {};
            items = event.data.items;
            sortItems(); // Sort items alphabetically before rendering
            filteredItems = [...items]; // Copy sorted items for filtering
            openFirst = false;
            initializeGrid();
        }
        players = event.data.players;
        updatePlayerList(players);
        document.body.style.display = 'block';
    }
});

// Function to sort items alphabetically
function sortItems() {
    items.sort((a, b) => a.label.localeCompare(b.label)); // Sort by label
}

function updatePlayerList(players) {
    // Reset selection if the previously selected player is no longer online
    if (selectedPlayerId !== 'self' && !players.some(player => String(player.id) === String(selectedPlayerId))) {
        selectPlayer('self', 'Yourself');
    }
    renderPlayerDropdown('');
}

// Render the filtered player dropdown list
function renderPlayerDropdown(query) {
    const search = query.toLowerCase();
    playerDropdown.innerHTML = '';

    const options = [{ id: 'self', name: 'Yourself' }, ...players];
    const matches = options.filter(player =>
        player.name.toLowerCase().includes(search) || String(player.id).toLowerCase().includes(search)
    );

    if (matches.length === 0) {
        const emptyOption = document.createElement('div');
        emptyOption.classList.add('player-option', 'no-results');
        emptyOption.textContent = 'No players found';
        playerDropdown.appendChild(emptyOption);
        return;
    }

    matches.forEach(player => {
        const option = document.createElement('div');
        option.classList.add('player-option');
        option.textContent = player.id === 'self' ? player.name : `${player.name} - ${player.id}`;
        option.addEventListener('click', () => selectPlayer(player.id, player.name));
        playerDropdown.appendChild(option);
    });
}

// Handle Player Selection
function selectPlayer(id, name) {
    selectedPlayerId = id;
    selectedPlayerName = name;
    playerSearch.value = name;
    playerDropdown.classList.add('hidden');
}

// Position the dropdown against the input so it isn't clipped by the modal's overflow
function positionPlayerDropdown() {
    const rect = playerSearch.getBoundingClientRect();
    playerDropdown.style.left = `${rect.left}px`;
    playerDropdown.style.top = `${rect.bottom + 4}px`;
    playerDropdown.style.width = `${rect.width}px`;
}

playerSearch.addEventListener('input', () => {
    renderPlayerDropdown(playerSearch.value);
    positionPlayerDropdown();
    playerDropdown.classList.remove('hidden');
});

playerSearch.addEventListener('focus', () => {
    renderPlayerDropdown(playerSearch.value);
    positionPlayerDropdown();
    playerDropdown.classList.remove('hidden');
});

document.addEventListener('click', (e) => {
    if (!e.target.closest('#player-select-wrapper')) {
        playerDropdown.classList.add('hidden');
    }
});

function initializeGrid() {
    grid.innerHTML = ''; 
    currentPage = 1;
    renderPage();
}

// Render a specific page with a limited number of items
function renderPage() {
    grid.innerHTML = '';
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const pageItems = filteredItems.slice(start, end);

    emptyState.classList.toggle('hidden', filteredItems.length > 0);

    pageItems.forEach(item => {
        grid.appendChild(createItemCard(item));
    });

    updatePaginationControls();
}

// Create an Item Card
function createItemCard(item) {
    const itemCard = document.createElement('div');
    itemCard.classList.add('item-card');
    itemCard.dataset.label = item.label;

    if (selectedItems[item.item]) {
        itemCard.classList.add('selected');
    }

    const imageUrl = `${imagePath}${item.item}.png`;

    itemCard.innerHTML = `
        <div class="item-image-wrap">
            <img src="${imageUrl}" alt="${item.item}" onerror="this.onerror=null; this.src='${placeholderImage}'">
        </div>
        <div class="item-name">${item.label}</div>
        <div class="item-id">${item.item}</div>
        <div class="quantity-control">
            <button type="button" class="qty-btn qty-decrease" aria-label="Decrease quantity">&minus;</button>
            <input type="number" class="quantity-selector" min="1" value="${selectedItems[item.item] ? selectedItems[item.item].quantity || 1 : 1}"
                    data-item-id="${item.item}" oninput="updateQuantity('${item.item}', this.value)">
            <button type="button" class="qty-btn qty-increase" aria-label="Increase quantity">+</button>
        </div>
    `;

    const quantityInput = itemCard.querySelector('.quantity-selector');

    if (item.limit) {
        quantityInput.addEventListener('change', () => {
            const quantity = parseInt(quantityInput.value, 10);
            if (quantity > item.limit) {
                quantityInput.value = item.limit;
                updateQuantity(item.item, item.limit);
            }
        });
    }

    itemCard.querySelector('.qty-decrease').addEventListener('click', (e) => {
        e.stopPropagation();
        adjustQuantity(quantityInput, -1, item.limit);
    });

    itemCard.querySelector('.qty-increase').addEventListener('click', (e) => {
        e.stopPropagation();
        adjustQuantity(quantityInput, 1, item.limit);
    });

    itemCard.addEventListener('click', (e) => {
        if (e.target.closest('.quantity-control')) return;
        toggleSelection(itemCard, item);
    });

    return itemCard;
}

// Adjust Quantity via Stepper Buttons
function adjustQuantity(quantityInput, delta, limit) {
    let quantity = (parseInt(quantityInput.value, 10) || 1) + delta;
    if (quantity < 1) quantity = 1;
    if (limit && quantity > limit) quantity = limit;
    quantityInput.value = quantity;
    updateQuantity(quantityInput.dataset.itemId, quantity);
}

// Toggle Item Selection
function toggleSelection(itemCard, item) {
    const quantityInput = itemCard.querySelector('.quantity-selector');
    const quantity = parseInt(quantityInput.value, 10);

    if (itemCard.classList.contains('selected')) {
        itemCard.classList.remove('selected');
        delete selectedItems[item.item];
    } else {
        itemCard.classList.add('selected');
        selectedItems[item.item] = { quantity, item: item.item, label: item.label, type: item.type };
    }

    updateSelectedCount();
}

// Update Quantity of Selected Items
function updateQuantity(itemId, newQuantity) {
    const quantity = parseInt(newQuantity, 10);
    if (selectedItems[itemId] !== undefined) {
        if (quantity > 0) {
            selectedItems[itemId].quantity = quantity;
        } else {
            delete selectedItems[itemId];
        }
    }
}

// Update the Selected Count Badge
function updateSelectedCount() {
    const count = Object.keys(selectedItems).length;
    selectedCountLabel.textContent = `${count} selected`;
    nextButton.disabled = count === 0;
}

// Handle Search
function filterItems() {
    const query = searchInput.value.toLowerCase();
    filteredItems = items.filter(item => item.label.toLowerCase().includes(query));
    currentPage = 1;
    renderPage();
}

searchInput.addEventListener('input', filterItems);

// Pagination Controls (Navigation Bar at Bottom)
function updatePaginationControls() {
    paginationContainer.innerHTML = `
        <button onclick="prevPage()" ${currentPage === 1 ? 'disabled' : ''}>Previous</button>
        <span>Page ${currentPage} of ${Math.ceil(filteredItems.length / itemsPerPage)}</span>
        <button onclick="nextPage()" ${currentPage * itemsPerPage >= filteredItems.length ? 'disabled' : ''}>Next</button>
    `;
}

function nextPage() {
    if (currentPage * itemsPerPage < filteredItems.length) {
        currentPage++;
        renderPage();
    }
}

function prevPage() {
    if (currentPage > 1) {
        currentPage--;
        renderPage();
    }
}

// Handle Next Button Click
nextButton.addEventListener('click', () => {
    if (Object.keys(selectedItems).length === 0) return;

    previewList.innerHTML = '';
    Object.values(selectedItems).forEach(item => {
        const itemPreview = document.createElement('div');
        itemPreview.classList.add('preview-item');
        itemPreview.innerHTML = `
            <div class="preview-item-info">
                <span class="preview-item-label">${item.label}</span>
                <span class="preview-item-id">${item.item}</span>
            </div>
            <span class="preview-item-qty">x${item.quantity}</span>
        `;
        previewList.appendChild(itemPreview);
    });

    modal.classList.remove('hidden');
});

// Handle Deselect All Button Click
deselectAll.addEventListener('click', () => {
    selectedItems = {};
    document.querySelectorAll('.selected').forEach(itemCard => {
        itemCard.classList.remove('selected');
    });
    updateSelectedCount();
});

// Close Modal
closeModal.addEventListener('click', () => {
    modal.classList.add('hidden');
});

// Handle Spawn Items
spawnButton.addEventListener('click', () => {
    fetch(`https://${GetParentResourceName()}/spawnItems`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: selectedItems, player: selectedPlayerId })
    });

    modal.classList.add('hidden');
});

// Press Escape to Hide UI
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.body.style.display = 'none';
        fetch(`https://${GetParentResourceName()}/closeUI`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
    }
});

// Initialize on Load
document.addEventListener('DOMContentLoaded', () => {
    initializeGrid();
    updateSelectedCount();
});
