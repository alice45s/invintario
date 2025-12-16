// Configurazione
const CONFIG = {
    itemsPerPage: 20,
    defaultSort: { column: 'codice', direction: 'asc' }
};

// Stato globale
let state = {
    inventoryData: null,
    currentCategory: 'all',
    currentSort: { ...CONFIG.defaultSort },
    currentPage: 1,
    searchTerm: '',
    filteredItems: []
};

// Inizializzazione
document.addEventListener('DOMContentLoaded', initApp);

async function initApp() {
    // Aggiornare la data
    updateDateInfo();
    
    // Caricare i dati
    await loadInventoryData();
    
    // Inizializzare gli eventi
    initEventListeners();
    
    // Visualizzare i dati
    renderTable();
    updateStats();
}

// Caricare i dati JSON
async function loadInventoryData() {
    try {
        showLoading(true);
        
        // Caricare il file JSON ordinato (inventory_sorted.json)
        // Se non disponibile, caricare l'originale
        let response = await fetch('inventory_cleaned.json');
        
        if (!response.ok) {
            response = await fetch('inventory.json');
            if (!response.ok) {
                throw new Error('Nessun file JSON trovato');
            }
        }
        
        state.inventoryData = await response.json();
        
        // Inizializzare i dati filtrati
        filterItems();
        
        showLoading(false);
        
    } catch (error) {
        showError('Errore di caricamento: ' + error.message);
    }
}

// Mostrare caricamento
function showLoading(show) {
    const tbody = document.getElementById('tableBody');
    const stats = document.getElementById('statsContainer');
    
    if (show) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="loading-cell">
                    <div class="loader"></div>
                    <p>Caricamento dati...</p>
                </td>
            </tr>
        `;
        
        stats.innerHTML = `
            <div class="loader"></div>
            <p>Caricamento statistiche...</p>
        `;
    }
}

// Mostrare un errore
function showError(message) {
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = `
        <tr>
            <td colspan="6" style="text-align: center; padding: 60px; color: #e74c3c;">
                <i class="fas fa-exclamation-triangle" style="font-size: 3rem; margin-bottom: 20px;"></i>
                <h3>Errore</h3>
                <p>${message}</p>
                <button onclick="location.reload()" style="
                    background: #3498db;
                    color: white;
                    border: none;
                    padding: 10px 20px;
                    border-radius: 5px;
                    cursor: pointer;
                    margin-top: 15px;
                ">
                    <i class="fas fa-redo"></i> Riprova
                </button>
            </td>
        </tr>
    `;
}

// Aggiornare la data
function updateDateInfo() {
    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    
    document.getElementById('dateInfo').textContent = 
        `Dati caricati il ${now.toLocaleDateString('it-IT', options)}`;
    
    document.getElementById('timestamp').textContent = 
        now.toLocaleString('it-IT');
}

// Filtrare gli articoli
function filterItems() {
    if (!state.inventoryData) return [];
    
    let items = [];
    
    // Recuperare tutti gli articoli della categoria selezionata
    if (state.currentCategory === 'all') {
        items = [
            ...(state.inventoryData.anime || []),
            ...(state.inventoryData.scatole || []),
            ...(state.inventoryData.separatori || []),
            ...(state.inventoryData.pedane || [])
        ];
    } else {
        items = state.inventoryData[state.currentCategory] || [];
    }
    
    // Aggiungere la categoria a ogni articolo
    items = items.map(item => ({
        ...item,
        category: state.currentCategory === 'all' ? getItemCategory(item.codice) : state.currentCategory
    }));
    
    // Applicare la ricerca
    if (state.searchTerm) {
        const term = state.searchTerm.toLowerCase();
        items = items.filter(item => 
            item.codice.toLowerCase().includes(term) ||
            item.nome.toLowerCase().includes(term)
        );
    }
    
    // Ordinare
    items.sort((a, b) => {
        let valA = a[state.currentSort.column] || '';
        let valB = b[state.currentSort.column] || '';
        
        if (state.currentSort.column.includes('pezzi')) {
            valA = parseFloat(valA) || 0;
            valB = parseFloat(valB) || 0;
            return state.currentSort.direction === 'asc' ? valA - valB : valB - valA;
        }
        
        valA = String(valA).toLowerCase();
        valB = String(valB).toLowerCase();
        return state.currentSort.direction === 'asc' ? 
            valA.localeCompare(valB) : 
            valB.localeCompare(valA);
    });
    
    state.filteredItems = items;
    return items;
}

// Ottenere la categoria di un articolo
function getItemCategory(codice) {
    if (!codice) return '';
    
    if (codice.startsWith('A') && codice.length === 3) return 'anime';
    if (codice.startsWith('S') || codice.startsWith('s')) return 'scatole';
    if (codice.startsWith('F') || codice.startsWith('f')) return 'separatori';
    if (codice.startsWith('P') || codice.startsWith('p')) return 'pedane';
    
    return '';
}

// Renderizzare la tabella
function renderTable() {
    const tbody = document.getElementById('tableBody');
    const items = state.filteredItems;
    
    // Aggiornare il contatore di ricerca
    document.getElementById('searchCount').textContent = items.length;
    
    if (items.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 60px; color: #7f8c8d;">
                    <i class="fas fa-search" style="font-size: 3rem; margin-bottom: 20px; opacity: 0.5;"></i>
                    <h3>Nessun risultato</h3>
                    <p>Nessun articolo corrisponde alla tua ricerca.</p>
                </td>
            </tr>
        `;
        updatePagination();
        return;
    }
    
    // Calcolare la paginazione
    const startIndex = (state.currentPage - 1) * CONFIG.itemsPerPage;
    const endIndex = startIndex + CONFIG.itemsPerPage;
    const pageItems = items.slice(startIndex, endIndex);
    
    // Generare le righe della tabella
    let html = '';
    
    pageItems.forEach(item => {
        const categoryClass = `badge-${item.category || getItemCategory(item.codice)}`;
        const categoryLabel = getCategoryLabel(item.category || getItemCategory(item.codice));
        
        html += `
            <tr>
                <td><strong>${escapeHtml(item.codice || '')}</strong></td>
                <td>${escapeHtml(item.nome || '')}</td>
                <td>${escapeHtml(item.misura || 'N/A')}</td>
                <td style="text-align: right;">${formatNumber(item.pezzi_bancale)}</td>
                <td style="text-align: right;">${formatNumber(item.totale_pezzi)}</td>
                <td><span class="category-badge ${categoryClass}">${categoryLabel}</span></td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
    
    // Aggiornare l'ordinamento visivo
    updateSortVisual();
    
    // Aggiornare la paginazione
    updatePagination();
}

// Aggiornare l'ordinamento visivo
function updateSortVisual() {
    // Reimpostare tutti gli ordinamenti
    document.querySelectorAll('th.sortable').forEach(th => {
        th.classList.remove('sorted-asc', 'sorted-desc');
        const icon = th.querySelector('i');
        if (icon) icon.className = 'fas fa-sort';
    });
    
    // Applicare l'ordinamento corrente
    const currentTh = document.querySelector(`th[data-sort="${state.currentSort.column}"]`);
    if (currentTh) {
        currentTh.classList.add(`sorted-${state.currentSort.direction}`);
        const icon = currentTh.querySelector('i');
        if (icon) {
            icon.className = state.currentSort.direction === 'asc' ? 
                'fas fa-sort-up' : 'fas fa-sort-down';
        }
    }
}

// Aggiornare la paginazione
function updatePagination() {
    const totalPages = Math.ceil(state.filteredItems.length / CONFIG.itemsPerPage);
    const pagination = document.getElementById('pagination');
    const pageNumbers = document.getElementById('pageNumbers');
    
    // Nascondere la paginazione se una sola pagina
    if (totalPages <= 1) {
        pagination.style.display = 'none';
        return;
    }
    
    pagination.style.display = 'flex';
    
    // Aggiornare i pulsanti
    document.getElementById('prevPage').disabled = state.currentPage === 1;
    document.getElementById('nextPage').disabled = state.currentPage === totalPages;
    
    // Generare i numeri di pagina
    let pageNumbersHtml = '';
    const maxPages = 5;
    let startPage = Math.max(1, state.currentPage - Math.floor(maxPages / 2));
    let endPage = Math.min(totalPages, startPage + maxPages - 1);
    
    if (endPage - startPage + 1 < maxPages) {
        startPage = Math.max(1, endPage - maxPages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
        pageNumbersHtml += `
            <div class="page-number ${i === state.currentPage ? 'active' : ''}" 
                 onclick="goToPage(${i})">
                ${i}
            </div>
        `;
    }
    
    pageNumbers.innerHTML = pageNumbersHtml;
}

// Andare a una pagina
function goToPage(page) {
    state.currentPage = page;
    renderTable();
}

// Aggiornare le statistiche
function updateStats() {
    if (!state.inventoryData) return;
    
    const statsContainer = document.getElementById('statsContainer');
    const totalItems = calculateTotalItems();
    
    const stats = {
        anime: state.inventoryData.anime?.length || 0,
        scatole: state.inventoryData.scatole?.length || 0,
        separatori: state.inventoryData.separatori?.length || 0,
        pedane: state.inventoryData.pedane?.length || 0,
        total: totalItems,
        displayed: state.filteredItems.length
    };
    
    statsContainer.innerHTML = `
        <div class="stat-card">
            <div class="stat-icon"><i class="fas fa-layer-group"></i></div>
            <div class="stat-value">${stats.total.toLocaleString()}</div>
            <div class="stat-label">Totale Articoli</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon"><i class="fas fa-eye"></i></div>
            <div class="stat-value">${stats.displayed.toLocaleString()}</div>
            <div class="stat-label">Visualizzati</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon"><i class="fas fa-roll"></i></div>
            <div class="stat-value">${stats.anime.toLocaleString()}</div>
            <div class="stat-label">Anime</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon"><i class="fas fa-box"></i></div>
            <div class="stat-value">${stats.scatole.toLocaleString()}</div>
            <div class="stat-label">Scatole</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon"><i class="fas fa-columns"></i></div>
            <div class="stat-value">${stats.separatori.toLocaleString()}</div>
            <div class="stat-label">Separatori</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon"><i class="fas fa-pallet"></i></div>
            <div class="stat-value">${stats.pedane.toLocaleString()}</div>
            <div class="stat-label">Pedane</div>
        </div>
    `;
    
    document.getElementById('totalCount').textContent = stats.total.toLocaleString();
}

// Calcolare il totale degli articoli
function calculateTotalItems() {
    if (!state.inventoryData) return 0;
    
    return (
        (state.inventoryData.anime?.length || 0) +
        (state.inventoryData.scatole?.length || 0) +
        (state.inventoryData.separatori?.length || 0) +
        (state.inventoryData.pedane?.length || 0)
    );
}

// Ottenere l'etichetta della categoria
function getCategoryLabel(category) {
    const labels = {
        'anime': 'Anime',
        'scatole': 'Scatole',
        'separatori': 'Separatori',
        'pedane': 'Pedane'
    };
    return labels[category] || category;
}

// Codificare HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Formattare i numeri
function formatNumber(num) {
    if (!num && num !== 0) return 'N/A';
    return new Intl.NumberFormat('it-IT').format(num);
}

// Inizializzare gli eventi
function initEventListeners() {
    // Categorie
    document.querySelectorAll('.cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.currentCategory = btn.dataset.category;
            state.currentPage = 1;
            filterItems();
            renderTable();
            updateStats();
        });
    });
    
    // Ordinamento colonne
    document.querySelectorAll('th.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const column = th.dataset.sort;
            
            if (state.currentSort.column === column) {
                state.currentSort.direction = state.currentSort.direction === 'asc' ? 'desc' : 'asc';
            } else {
                state.currentSort = { column, direction: 'asc' };
            }
            
            filterItems();
            renderTable();
        });
    });
    
    // Ricerca
    const searchInput = document.getElementById('searchInput');
    let searchTimeout;
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            state.searchTerm = searchInput.value;
            state.currentPage = 1;
            filterItems();
            renderTable();
            updateStats();
        }, 300);
    });
    
    // Paginazione
    document.getElementById('prevPage').addEventListener('click', () => {
        if (state.currentPage > 1) {
            state.currentPage--;
            renderTable();
        }
    });
    
    document.getElementById('nextPage').addEventListener('click', () => {
        const totalPages = Math.ceil(state.filteredItems.length / CONFIG.itemsPerPage);
        if (state.currentPage < totalPages) {
            state.currentPage++;
            renderTable();
        }
    });
    
    // Stampa
    document.getElementById('printBtn').addEventListener('click', () => {
        document.getElementById('printModal').style.display = 'flex';
    });
    
    document.getElementById('closeModal').addEventListener('click', () => {
        document.getElementById('printModal').style.display = 'none';
    });
    
    document.getElementById('cancelPrint').addEventListener('click', () => {
        document.getElementById('printModal').style.display = 'none';
    });
    
    document.getElementById('confirmPrint').addEventListener('click', printInventory);
    
    // Chiudere il modal cliccando all'esterno
    document.getElementById('printModal').addEventListener('click', (e) => {
        if (e.target.id === 'printModal') {
            document.getElementById('printModal').style.display = 'none';
        }
    });
    
    // Esporta CSV
    document.getElementById('exportBtn').addEventListener('click', exportToCSV);
    
    // Aggiorna
    document.getElementById('refreshBtn').addEventListener('click', () => {
        state.currentPage = 1;
        state.searchTerm = '';
        state.currentCategory = 'all';
        state.currentSort = { ...CONFIG.defaultSort };
        
        document.getElementById('searchInput').value = '';
        document.querySelectorAll('.cat-btn').forEach((btn, index) => {
            btn.classList.toggle('active', index === 0);
        });
        
        filterItems();
        renderTable();
        updateStats();
    });
}

// Esporta in CSV
function exportToCSV() {
    const items = state.filteredItems.length > 0 ? state.filteredItems : 
        filterItems().slice(0, CONFIG.itemsPerPage);
    
    if (items.length === 0) {
        alert('Nessun dato da esportare');
        return;
    }
    
    const headers = ['Codice', 'Nome', 'Dimensioni', 'Pezzi/Pallet', 'Totale Pezzi', 'Categoria'];
    const csvContent = [
        headers.join(','),
        ...items.map(item => [
            `"${item.codice || ''}"`,
            `"${item.nome || ''}"`,
            `"${item.misura || ''}"`,
            item.pezzi_bancale || '',
            item.totale_pezzi || '',
            `"${getCategoryLabel(item.category)}"`
        ].join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventario_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Stampa l'inventario
function printInventory() {
    const scope = document.querySelector('input[name="printScope"]:checked').value;
    const selectedColumns = Array.from(document.querySelectorAll('input[name="printColumns"]:checked'))
        .map(cb => cb.value);
    const options = Array.from(document.querySelectorAll('input[name="printOptions"]:checked'))
        .map(cb => cb.value);
    
    let itemsToPrint = [];
    
    switch (scope) {
        case 'current':
            itemsToPrint = state.filteredItems.slice(
                (state.currentPage - 1) * CONFIG.itemsPerPage,
                state.currentPage * CONFIG.itemsPerPage
            );
            break;
        case 'all':
            itemsToPrint = filterItems();
            break;
        case 'category':
            itemsToPrint = state.filteredItems;
            break;
    }
    
    if (itemsToPrint.length === 0) {
        alert('Nessun articolo da stampare');
        return;
    }
    
    // Creare il contenuto di stampa
    let printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Inventario Stampato</title>
            <style>
                @page { margin: 5mm; }
                body { 
                    font-family: Arial, sans-serif; 
                    margin: 0; 
                    padding: 0;
                    font-size: 14px; /* Augmentation de la taille de base */
                }
                .print-header { 
                    text-align: center; 
                    margin-bottom: 25px; 
                    padding-bottom: 15px; 
                    border-bottom: 2px solid #000; 
                }
                .print-title { 
                    font-size: 28px; /* Augmenté de 24px */
                    font-weight: bold; 
                    margin-bottom: 8px;
                }
                .print-subtitle { 
                    color: #666; 
                    margin-bottom: 15px;
                    font-size: 16px; /* Ajout d'une taille spécifique */
                }
                .print-table { 
                    width: 100%; 
                    border-collapse: collapse; 
                    margin-top: 25px; 
                    font-size: 13px; /* Augmenté de 12px */
                    border: 3px solid #000000ff;
                }
                .print-table th { 
                    background: #000000ff; 
                    font-weight: bold; 
                    text-align: left; 
                    padding: 10px 8px; /* Plus de padding vertical */
                    border: 3px solid #000000ff;
                    font-size: 14px; /* Police plus grande pour l'en-tête */
                }
                .print-table td { 
                    padding: 9px 8px; /* Plus de padding vertical */
                    border: 3px solid #000000ff;
                    font-size: 18px; /* Police plus grande pour les cellules */
                }
                .print-footer { 
                    margin-top: 35px; 
                    padding-top: 15px; 
                    border-top: 1px solid #ddd; 
                    font-size: 12px; /* Augmenté de 11px */
                    color: #666; 
                }
                .print-summary { 
                    background: #f9f9f9; 
                    padding: 20px; 
                    border-radius: 5px; 
                    margin-bottom: 25px;
                    font-size: 14px; /* Taille augmentée */
                }
                .print-summary h3 { 
                    margin-top: 0; 
                    margin-bottom: 15px;
                    font-size: 18px; /* Taille augmentée */
                }
                .category-badge { 
                    display: inline-block; 
                    padding: 4px 10px; 
                    border-radius: 10px; 
                    font-size: 11px; /* Augmenté de 10px */
                    font-weight: bold; 
                }
                .badge-anime { background: #e8f5e9; color: #2e7d32; }
                .badge-scatole { background: #fff3e0; color: #ef6c00; }
                .badge-separatori { background: #f3e5f5; color: #7b1fa2; }
                .badge-pedane { background: #e3f2fd; color: #1565c0; }
                
                /* Pour l'impression sur plusieurs pages */
                @media print {
                    .no-print { display: none; }
                    /* S'assurer que les lignes ne se cassent pas */
                    .print-table td, .print-table th {
                        page-break-inside: avoid;
                    }
                    /* Forcer les sauts de page après chaque 30 lignes */
                    tr:nth-child(0n) {
                        page-break-after: always;
                    }
                }
            </style>
        </head>
        <body>
            <div class="print-header">
                <div class="print-title">Inventario Manuale</div>
    `;
    
    // Aggiungere la data se richiesta
    if (options.includes('date')) {
        printContent += `<div class="print-subtitle">Stampato il ${new Date().toLocaleString('it-IT')}</div>`;
    }
    
    printContent += `<div class="print-subtitle">${itemsToPrint.length} articoli</div>`;
    
    // Aggiungere il riepilogo se richiesto
    if (options.includes('summary')) {
        const categories = {};
        itemsToPrint.forEach(item => {
            const cat = item.category || getItemCategory(item.codice);
            categories[cat] = (categories[cat] || 0) + 1;
        });
        
        printContent += `
            <div class="print-summary">
                <h3>Riepilogo</h3>
                <div>Totale: ${itemsToPrint.length} articoli</div>
                ${Object.entries(categories).map(([cat, count]) => 
                    `<div>${getCategoryLabel(cat)}: ${count}</div>`
                ).join('')}
            </div>
        `;
    }
    
    // Aggiungere la tabella
    printContent += `
            </div>
            <table class="print-table">
                <thead>
                    <tr>
    `;
    
    // Aggiungere le colonne selezionate
    if (selectedColumns.includes('codice')) printContent += '<th>Codice</th>';
    if (selectedColumns.includes('nome')) printContent += '<th>Nome</th>';
    if (selectedColumns.includes('misura')) printContent += '<th>Dimensioni</th>';
    if (selectedColumns.includes('pezzi_bancale')) printContent += '<th>Pezzi/Pallet</th>';
    if (selectedColumns.includes('totale_pezzi')) printContent += '<th>Totale Pezzi</th>';
    if (selectedColumns.includes('category')) printContent += '<th>Categoria</th>';
    
    printContent += `
                    </tr>
                </thead>
                <tbody>
    `;
    
    // Aggiungere le righe
    itemsToPrint.forEach(item => {
        const categoryClass = `badge-${item.category || getItemCategory(item.codice)}`;
        const categoryLabel = getCategoryLabel(item.category || getItemCategory(item.codice));
        
        printContent += '<tr>';
        if (selectedColumns.includes('codice')) printContent += `<td>${item.codice || ''}</td>`;
        if (selectedColumns.includes('nome')) printContent += `<td>${item.nome || ''}</td>`;
        if (selectedColumns.includes('misura')) printContent += `<td>${item.misura || 'N/A'}</td>`;
        if (selectedColumns.includes('pezzi_bancale')) printContent += `<td style="text-align: right;">${formatNumber(item.pezzi_bancale)}</td>`;
        if (selectedColumns.includes('totale_pezzi')) printContent += `<td style="text-align: right;">${formatNumber(item.totale_pezzi)}</td>`;
        if (selectedColumns.includes('category')) printContent += `<td><span class="category-badge ${categoryClass}">${categoryLabel}</span></td>`;
        printContent += '</tr>';
    });
    
    printContent += `
                </tbody>
            </table>
            <div class="print-footer">
                <div>Pagina 1/1</div>
                <div>Generato automaticamente</div>
            </div>
        </body>
        </html>
    `;
    
    // Aprire una nuova finestra e stampare
    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    
    // Chiudere il modal
    document.getElementById('printModal').style.display = 'none';
    
    // Stampare dopo un breve ritardo
    setTimeout(() => {
        printWindow.focus();
        printWindow.print();
        printWindow.close();
    }, 500);
}