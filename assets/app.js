(function(){
  const PASSWORD = "Audi0001!";
  let authed = false;
  let pdfLines = [];
  let currentFilter = 'all';
  let currentSort = 'original';

  // Color palette for line items
  const COLORS = {
    none: { bg: '#ffffff', name: 'None', border: '#e5e7eb' },
    red: { bg: '#fee2e2', name: 'Red', border: '#fca5a5' },
    orange: { bg: '#fed7aa', name: 'Orange', border: '#fdba74' },
    yellow: { bg: '#fef3c7', name: 'Yellow', border: '#fcd34d' },
    green: { bg: '#d1fae5', name: 'Green', border: '#6ee7b7' },
    blue: { bg: '#dbeafe', name: 'Blue', border: '#93c5fd' },
    purple: { bg: '#e9d5ff', name: 'Purple', border: '#c084fc' },
    pink: { bg: '#fce7f3', name: 'Pink', border: '#f9a8d4' }
  };

  // Priority levels
  const PRIORITIES = {
    none: 0,
    low: 1,
    medium: 2,
    high: 3,
    critical: 4
  };

  function renderLogin() {
    const root = document.getElementById("root");
    root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;height:100vh;background:#f3f4f6">
        <div style="background:#fff;padding:2rem;border-radius:0.75rem;box-shadow:0 2px 6px rgba(0,0,0,0.1);width:300px">
          <h2 style="margin-bottom:1rem;text-align:center">Enter Password</h2>
          <input id="pwinput" type="password" style="width:100%;padding:0.5rem;margin-bottom:1rem;border:1px solid #ccc;border-radius:0.375rem" />
          <button id="pwbtn" style="width:100%;background:#2563eb;color:#fff;padding:0.5rem;border:none;border-radius:0.375rem">Login</button>
        </div>
      </div>
    `;
    document.getElementById("pwinput").addEventListener('keypress', (e) => {
      if (e.key === 'Enter') document.getElementById("pwbtn").click();
    });
    document.getElementById("pwbtn").onclick = () => {
      const val = document.getElementById("pwinput").value;
      if(val === PASSWORD) {
        authed = true;
        renderApp();
      } else {
        alert("Wrong password");
      }
    }
  }

  async function parsePDF(file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let allText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      allText += pageText + '\n';
    }

    // Split into lines and filter empty ones
    const lines = allText.split('\n').filter(line => line.trim().length > 0);

    return lines.map((text, index) => ({
      id: index,
      text: text.trim(),
      color: 'none',
      priority: 'none',
      notes: ''
    }));
  }

  function handlePDFUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const loadingMsg = document.getElementById('loading-msg');
    loadingMsg.style.display = 'block';

    parsePDF(file).then(lines => {
      pdfLines = lines;
      loadingMsg.style.display = 'none';
      renderEstimateView();
    }).catch(err => {
      loadingMsg.style.display = 'none';
      alert('Error parsing PDF: ' + err.message);
    });
  }

  function updateLineProperty(id, property, value) {
    const line = pdfLines.find(l => l.id === id);
    if (line) {
      line[property] = value;
      renderEstimateView();
    }
  }

  function getFilteredAndSortedLines() {
    let filtered = [...pdfLines];

    // Apply filter
    if (currentFilter !== 'all') {
      if (currentFilter.startsWith('color-')) {
        const color = currentFilter.replace('color-', '');
        filtered = filtered.filter(line => line.color === color);
      } else if (currentFilter.startsWith('priority-')) {
        const priority = currentFilter.replace('priority-', '');
        filtered = filtered.filter(line => line.priority === priority);
      }
    }

    // Apply sort
    if (currentSort === 'priority') {
      filtered.sort((a, b) => PRIORITIES[b.priority] - PRIORITIES[a.priority]);
    } else if (currentSort === 'color') {
      filtered.sort((a, b) => a.color.localeCompare(b.color));
    }

    return filtered;
  }

  function exportToCSV() {
    const headers = ['Line #', 'Text', 'Color', 'Priority', 'Notes'];
    const rows = pdfLines.map(line => [
      line.id + 1,
      `"${line.text.replace(/"/g, '""')}"`,
      line.color,
      line.priority,
      `"${line.notes.replace(/"/g, '""')}"`
    ]);

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    downloadFile(csv, 'estimate-export.csv', 'text/csv');
  }

  function exportToJSON() {
    const json = JSON.stringify(pdfLines, null, 2);
    downloadFile(json, 'estimate-export.json', 'application/json');
  }

  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderApp() {
    const root = document.getElementById("root");
    root.innerHTML = `
      <div style="padding:2rem;max-width:1200px;margin:auto">
        <h1 style="font-size:1.875rem;font-weight:bold;margin-bottom:1.5rem">PDF Estimate Prioritizer</h1>

        <div style="background:#fff;padding:1.5rem;border-radius:0.75rem;box-shadow:0 2px 6px rgba(0,0,0,0.1);margin-bottom:1.5rem">
          <h2 style="font-size:1.25rem;font-weight:600;margin-bottom:1rem">Upload PDF Estimate</h2>
          <input type="file" id="pdf-upload" accept=".pdf" style="display:block;margin-bottom:0.5rem" />
          <p id="loading-msg" style="display:none;color:#2563eb;margin-top:0.5rem">Processing PDF...</p>
        </div>

        <div id="estimate-container"></div>
      </div>
    `;

    document.getElementById('pdf-upload').addEventListener('change', handlePDFUpload);
  }

  function renderEstimateView() {
    const container = document.getElementById('estimate-container');
    if (pdfLines.length === 0) {
      container.innerHTML = '';
      return;
    }

    const filteredLines = getFilteredAndSortedLines();
    const stats = calculateStats();

    container.innerHTML = `
      <div style="background:#fff;padding:1.5rem;border-radius:0.75rem;box-shadow:0 2px 6px rgba(0,0,0,0.1);margin-bottom:1.5rem">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:1rem">
          <h2 style="font-size:1.25rem;font-weight:600;margin:0">Estimate Lines (${filteredLines.length} of ${pdfLines.length})</h2>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
            <button id="btn-export-csv" style="padding:0.5rem 1rem;background:#059669;color:#fff;border:none;border-radius:0.375rem">Export CSV</button>
            <button id="btn-export-json" style="padding:0.5rem 1rem;background:#7c3aed;color:#fff;border:none;border-radius:0.375rem">Export JSON</button>
          </div>
        </div>

        <!-- Stats -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1rem;margin-bottom:1rem;padding:1rem;background:#f9fafb;border-radius:0.5rem">
          ${Object.entries(stats.colors).filter(([k,v]) => k !== 'none' && v > 0).map(([color, count]) => `
            <div style="text-align:center">
              <div style="width:20px;height:20px;background:${COLORS[color].bg};border:2px solid ${COLORS[color].border};border-radius:4px;margin:0 auto 0.25rem"></div>
              <div style="font-size:0.875rem;color:#6b7280">${COLORS[color].name}: ${count}</div>
            </div>
          `).join('')}
          ${Object.entries(stats.priorities).filter(([k,v]) => k !== 'none' && v > 0).map(([priority, count]) => `
            <div style="text-align:center">
              <div style="font-size:0.875rem;font-weight:600;text-transform:capitalize">${priority}</div>
              <div style="font-size:0.875rem;color:#6b7280">${count} items</div>
            </div>
          `).join('')}
        </div>

        <!-- Filters and Sorting -->
        <div style="display:flex;gap:1rem;margin-bottom:1rem;flex-wrap:wrap">
          <div>
            <label style="display:block;font-size:0.875rem;font-weight:500;margin-bottom:0.25rem">Filter:</label>
            <select id="filter-select" style="padding:0.5rem;border:1px solid #d1d5db;border-radius:0.375rem">
              <option value="all">All Items</option>
              <optgroup label="By Color">
                ${Object.keys(COLORS).filter(c => c !== 'none').map(color => `
                  <option value="color-${color}">${COLORS[color].name}</option>
                `).join('')}
              </optgroup>
              <optgroup label="By Priority">
                <option value="priority-low">Low Priority</option>
                <option value="priority-medium">Medium Priority</option>
                <option value="priority-high">High Priority</option>
                <option value="priority-critical">Critical Priority</option>
              </optgroup>
            </select>
          </div>

          <div>
            <label style="display:block;font-size:0.875rem;font-weight:500;margin-bottom:0.25rem">Sort:</label>
            <select id="sort-select" style="padding:0.5rem;border:1px solid #d1d5db;border-radius:0.375rem">
              <option value="original">Original Order</option>
              <option value="priority">By Priority</option>
              <option value="color">By Color</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Line Items -->
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        ${filteredLines.map(line => renderLineItem(line)).join('')}
      </div>
    `;

    // Event listeners
    document.getElementById('btn-export-csv').addEventListener('click', exportToCSV);
    document.getElementById('btn-export-json').addEventListener('click', exportToJSON);
    document.getElementById('filter-select').addEventListener('change', (e) => {
      currentFilter = e.target.value;
      renderEstimateView();
    });
    document.getElementById('sort-select').addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderEstimateView();
    });

    // Set current filter/sort values
    document.getElementById('filter-select').value = currentFilter;
    document.getElementById('sort-select').value = currentSort;

    // Add event listeners for each line
    filteredLines.forEach(line => {
      document.getElementById(`color-${line.id}`).addEventListener('change', (e) => {
        updateLineProperty(line.id, 'color', e.target.value);
      });
      document.getElementById(`priority-${line.id}`).addEventListener('change', (e) => {
        updateLineProperty(line.id, 'priority', e.target.value);
      });
      document.getElementById(`notes-${line.id}`).addEventListener('blur', (e) => {
        updateLineProperty(line.id, 'notes', e.target.value);
      });
    });
  }

  function renderLineItem(line) {
    const colorStyle = COLORS[line.color];
    return `
      <div style="background:${colorStyle.bg};border:2px solid ${colorStyle.border};border-radius:0.5rem;padding:1rem;transition:all 0.2s">
        <div style="display:flex;justify-content:space-between;align-items:start;gap:1rem;margin-bottom:0.5rem">
          <div style="flex:1;min-width:0">
            <div style="font-size:0.75rem;color:#6b7280;margin-bottom:0.25rem">Line ${line.id + 1}</div>
            <div style="font-size:0.95rem;word-wrap:break-word">${escapeHtml(line.text)}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 2fr;gap:0.75rem;margin-top:0.75rem">
          <div>
            <label style="display:block;font-size:0.75rem;font-weight:500;margin-bottom:0.25rem;color:#374151">Color</label>
            <select id="color-${line.id}" style="width:100%;padding:0.375rem;border:1px solid #d1d5db;border-radius:0.375rem;font-size:0.875rem">
              ${Object.entries(COLORS).map(([key, val]) => `
                <option value="${key}" ${line.color === key ? 'selected' : ''}>${val.name}</option>
              `).join('')}
            </select>
          </div>

          <div>
            <label style="display:block;font-size:0.75rem;font-weight:500;margin-bottom:0.25rem;color:#374151">Priority</label>
            <select id="priority-${line.id}" style="width:100%;padding:0.375rem;border:1px solid #d1d5db;border-radius:0.375rem;font-size:0.875rem">
              <option value="none" ${line.priority === 'none' ? 'selected' : ''}>None</option>
              <option value="low" ${line.priority === 'low' ? 'selected' : ''}>Low</option>
              <option value="medium" ${line.priority === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="high" ${line.priority === 'high' ? 'selected' : ''}>High</option>
              <option value="critical" ${line.priority === 'critical' ? 'selected' : ''}>Critical</option>
            </select>
          </div>

          <div>
            <label style="display:block;font-size:0.75rem;font-weight:500;margin-bottom:0.25rem;color:#374151">Notes</label>
            <input type="text" id="notes-${line.id}" value="${escapeHtml(line.notes)}" placeholder="Add notes..." style="width:100%;padding:0.375rem;border:1px solid #d1d5db;border-radius:0.375rem;font-size:0.875rem" />
          </div>
        </div>
      </div>
    `;
  }

  function calculateStats() {
    const stats = {
      colors: {},
      priorities: {}
    };

    Object.keys(COLORS).forEach(color => {
      stats.colors[color] = pdfLines.filter(l => l.color === color).length;
    });

    Object.keys(PRIORITIES).forEach(priority => {
      stats.priorities[priority] = pdfLines.filter(l => l.priority === priority).length;
    });

    return stats;
  }

  function escapeHtml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  if(!authed) renderLogin();
})();
