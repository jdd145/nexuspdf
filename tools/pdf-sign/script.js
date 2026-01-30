/* ================================
   NexusPDF - Signature Tool
   Version corrigée et améliorée
   ================================ */

// Configuration PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

// Variables globales
let pdfDoc = null;
let pdfBytes = null;
let pageNum = 1;
let pageCount = 0;
let zoom = 1;
let renderTask = null;

let preparedSignature = null;
let signatures = [];
let selectedSignature = null;

// État pour undo/redo
let signatureHistory = [[]];
let historyIndex = 0;

// État pour dessin
let drawing = false;
let drawHistory = [];
let drawRedoStack = [];

// Références DOM
const pdfCanvas = document.getElementById("pdfCanvas");
const pdfCtx = pdfCanvas.getContext("2d");
const layer = document.getElementById("signatureLayer");
const drawCanvas = document.getElementById("drawCanvas");
const drawCtx = drawCanvas.getContext("2d", { willReadFrequently: true });

// Initialisation
document.addEventListener('DOMContentLoaded', initApp);

function initApp() {
    initDrawCanvas();
    initTabs();
    initEventListeners();
    initTheme();
    updateUI();
}

// Initialisation du canvas de dessin
function initDrawCanvas() {
    const dpi = window.devicePixelRatio || 1;
    const width = drawCanvas.clientWidth || 300;
    const height = 200;
    
    drawCanvas.width = width * dpi;
    drawCanvas.height = height * dpi;
    drawCanvas.style.width = width + 'px';
    drawCanvas.style.height = height + 'px';
    
    drawCtx.scale(dpi, dpi);
    drawCtx.lineCap = 'round';
    drawCtx.lineJoin = 'round';
    drawCtx.lineWidth = 2;
    drawCtx.strokeStyle = '#000000';
    
    // Initialiser l'état du dessin
    saveDrawState();
    updateDrawButtons();
}

// Gestion des onglets
function initTabs() {
    const tabs = document.querySelectorAll('.tab');
    const tabPanels = document.querySelectorAll('.tab-panel');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.dataset.tab;
            
            // Mettre à jour les onglets
            tabs.forEach(t => t.classList.remove('active'));
            tabPanels.forEach(p => p.classList.remove('active'));
            
            tab.classList.add('active');
            document.getElementById(`tab-${tabName}`).classList.add('active');
            
            // Si on passe à l'onglet texte, mettre à jour l'aperçu
            if (tabName === 'text') {
                updateTextPreview();
            }
        });
    });
}

// Initialisation des événements
function initEventListeners() {
    // Navigation PDF
    document.getElementById("pdfInput").addEventListener('change', handlePdfUpload);
    document.getElementById("prevPage").addEventListener('click', () => changePage(-1));
    document.getElementById("nextPage").addEventListener('click', () => changePage(1));
    document.getElementById("zoomIn").addEventListener('click', () => changeZoom(0.2));
    document.getElementById("zoomOut").addEventListener('click', () => changeZoom(-0.2));
    
    // Dessin
    drawCanvas.addEventListener('pointerdown', startDrawing);
    drawCanvas.addEventListener('pointermove', draw);
    drawCanvas.addEventListener('pointerup', stopDrawing);
    drawCanvas.addEventListener('pointerleave', stopDrawing);
    
    document.getElementById("drawColor").addEventListener('input', updateDrawColor);
    document.getElementById("drawSize").addEventListener('input', updateDrawSize);
    document.getElementById("undoDraw").addEventListener('click', undoDraw);
    document.getElementById("redoDraw").addEventListener('click', redoDraw);
    document.getElementById("clearDraw").addEventListener('click', clearDrawing);
    
    // Texte
    document.getElementById("textInput").addEventListener('input', updateTextPreview);
    document.getElementById("textFont").addEventListener('change', updateTextPreview);
    document.getElementById("textSize").addEventListener('input', updateTextPreview);
    document.getElementById("textColor").addEventListener('input', updateTextPreview);
    
    // Contrôles signature
    document.getElementById("sigScale").addEventListener('input', updateScaleValue);
    document.getElementById("sigRotate").addEventListener('input', updateRotateValue);
    
    // Boutons actions
    document.getElementById("createSignature").addEventListener('click', createSignature);
    document.getElementById("downloadPdf").addEventListener('click', exportPdf);
    document.getElementById("themeToggle").addEventListener('click', toggleTheme);
    document.getElementById("saveProject").addEventListener('click', saveProject);
    document.getElementById("loadProject").addEventListener('click', () => document.getElementById("pdfInput").click());
    
    // Placement de signature
    pdfCanvas.addEventListener('click', placeSignature);
    
    // Raccourcis clavier
    document.addEventListener('keydown', handleKeydown);
    
    // Drag and drop
    setupDragAndDrop();
    
    // Redimensionnement fenêtre
    window.addEventListener('resize', () => {
        if (pdfDoc) renderPage();
        initDrawCanvas();
    });
}

// Gestion du thème
function initTheme() {
    const savedTheme = localStorage.getItem('nexuspdf-theme') || 'light';
    document.body.setAttribute('data-theme', savedTheme);
    updateThemeIcon();
}

function toggleTheme() {
    const currentTheme = document.body.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    document.body.setAttribute('data-theme', newTheme);
    localStorage.setItem('nexuspdf-theme', newTheme);
    updateThemeIcon();
    renderPage(); // Re-render pour ajuster les couleurs
}

function updateThemeIcon() {
    const icon = document.querySelector('#themeToggle i');
    const currentTheme = document.body.getAttribute('data-theme');
    
    icon.className = currentTheme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
}

// Upload PDF
async function handlePdfUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (file.type !== 'application/pdf') {
        showNotification('Veuillez sélectionner un fichier PDF', 'error');
        return;
    }
    
    if (file.size > 50 * 1024 * 1024) {
        showNotification('Le fichier est trop volumineux (max 50MB)', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        pdfBytes = await file.arrayBuffer();
        pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes }).promise;
        pageCount = pdfDoc.numPages;
        pageNum = 1;
        
        document.getElementById("fileInfo").textContent = file.name;
        await renderPage();
        document.getElementById("downloadPdf").disabled = false;
        
        showNotification('PDF chargé avec succès', 'success');
    } catch (error) {
        showNotification('Erreur lors du chargement du PDF', 'error');
        console.error(error);
    } finally {
        showLoading(false);
    }
}

// Rendu de page
async function renderPage() {
    if (!pdfDoc) return;
    
    if (renderTask) {
        try {
            await renderTask.cancel();
        } catch (e) {}
    }
    
    try {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: zoom });
        
        // Ajuster le canvas
        const dpi = window.devicePixelRatio || 1;
        pdfCanvas.width = viewport.width * dpi;
        pdfCanvas.height = viewport.height * dpi;
        pdfCanvas.style.width = viewport.width + 'px';
        pdfCanvas.style.height = viewport.height + 'px';
        
        // Ajuster la couche de signatures
        layer.style.width = viewport.width + 'px';
        layer.style.height = viewport.height + 'px';
        
        // Rendre la page
        const renderContext = {
            canvasContext: pdfCtx,
            viewport: viewport,
            transform: [dpi, 0, 0, dpi, 0, 0]
        };
        
        renderTask = page.render(renderContext);
        await renderTask.promise;
        
        // Mettre à jour l'UI
        document.getElementById("pageInfo").textContent = `${pageNum} / ${pageCount}`;
        document.getElementById("zoomLevel").textContent = `${Math.round(zoom * 100)}%`;
        
        // Rendre les signatures
        renderSignatures();
    } catch (error) {
        if (error.name === 'RenderingCancelled') return;
        showNotification('Erreur lors du rendu de la page', 'error');
        console.error(error);
    }
}

// Navigation
function changePage(delta) {
    const newPage = pageNum + delta;
    if (newPage >= 1 && newPage <= pageCount) {
        pageNum = newPage;
        renderPage();
    }
}

function changeZoom(delta) {
    const newZoom = Math.max(0.2, Math.min(3, zoom + delta));
    if (Math.abs(newZoom - zoom) > 0.01) {
        zoom = newZoom;
        renderPage();
    }
}

// Dessin
function startDrawing(event) {
    drawing = true;
    const rect = drawCanvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    drawCtx.beginPath();
    drawCtx.moveTo(x, y);
    draw(event);
}

function draw(event) {
    if (!drawing) return;
    
    const rect = drawCanvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    drawCtx.lineTo(x, y);
    drawCtx.stroke();
}

function stopDrawing() {
    if (!drawing) return;
    
    drawing = false;
    drawCtx.closePath();
    saveDrawState();
    updateDrawButtons();
}

function updateDrawColor() {
    drawCtx.strokeStyle = document.getElementById("drawColor").value;
}

function updateDrawSize() {
    const size = document.getElementById("drawSize").value;
    drawCtx.lineWidth = size;
    document.getElementById("drawSizeValue").textContent = `${size}px`;
}

function saveDrawState() {
    drawHistory.push(drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height));
    drawRedoStack = [];
    updateDrawButtons();
}

function undoDraw() {
    if (drawHistory.length > 1) {
        drawRedoStack.push(drawHistory.pop());
        const prevState = drawHistory[drawHistory.length - 1];
        drawCtx.putImageData(prevState, 0, 0);
        updateDrawButtons();
    }
}

function redoDraw() {
    if (drawRedoStack.length > 0) {
        const nextState = drawRedoStack.pop();
        drawHistory.push(nextState);
        drawCtx.putImageData(nextState, 0, 0);
        updateDrawButtons();
    }
}

function clearDrawing() {
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    saveDrawState();
}

function updateDrawButtons() {
    const undoBtn = document.getElementById("undoDraw");
    const redoBtn = document.getElementById("redoDraw");
    
    undoBtn.disabled = drawHistory.length <= 1;
    redoBtn.disabled = drawRedoStack.length === 0;
}

// Signature texte
function updateTextPreview() {
    const text = document.getElementById("textInput").value || 'Signature';
    const fontSize = document.getElementById("textSize").value;
    const fontFamily = document.getElementById("textFont").value;
    const color = document.getElementById("textColor").value;
    
    const textPreview = document.getElementById("textPreview");
    textPreview.textContent = text;
    textPreview.style.fontFamily = fontFamily;
    textPreview.style.fontSize = `${fontSize}px`;
    textPreview.style.color = color;
    
    document.getElementById("textSizeValue").textContent = `${fontSize}px`;
}

// Création de signature
async function createSignature() {
    const activeTab = document.querySelector('.tab.active').dataset.tab;
    
    if (activeTab === 'draw') {
        // Vérifier s'il y a un dessin
        const imageData = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);
        let hasDrawing = false;
        
        // Vérifier les pixels alpha
        for (let i = 3; i < imageData.data.length; i += 4) {
            if (imageData.data[i] > 10) {
                hasDrawing = true;
                break;
            }
        }
        
        if (!hasDrawing) {
            showNotification('Veuillez d\'abord dessiner une signature', 'warning');
            return;
        }
        
        const dataURL = drawCanvas.toDataURL('image/png');
        const img = new Image();
        
        await new Promise((resolve) => {
            img.onload = resolve;
            img.src = dataURL;
        });
        
        preparedSignature = {
            type: 'draw',
            dataURL: dataURL,
            width: img.naturalWidth / window.devicePixelRatio,
            height: img.naturalHeight / window.devicePixelRatio
        };
        
    } else if (activeTab === 'text') {
        const text = document.getElementById("textInput").value || 'Signature';
        const fontSize = parseInt(document.getElementById("textSize").value);
        const fontFamily = document.getElementById("textFont").value;
        const color = document.getElementById("textColor").value;
        
        // Créer un canvas temporaire pour le texte
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        
        // Configurer la police
        tempCtx.font = `${fontSize}px ${fontFamily}`;
        const textMetrics = tempCtx.measureText(text);
        
        // Taille du canvas avec marge
        const padding = 20;
        const textWidth = textMetrics.width;
        const textHeight = fontSize;
        
        tempCanvas.width = (textWidth + padding * 2) * 2;
        tempCanvas.height = (textHeight + padding * 2) * 2;
        
        // Redessiner avec la bonne taille et DPI
        tempCtx.scale(2, 2);
        tempCtx.font = `${fontSize}px ${fontFamily}`;
        tempCtx.fillStyle = color;
        tempCtx.textAlign = 'center';
        tempCtx.textBaseline = 'middle';
        tempCtx.fillText(text, (tempCanvas.width/2)/2, (tempCanvas.height/2)/2);
        
        preparedSignature = {
            type: 'text',
            dataURL: tempCanvas.toDataURL('image/png'),
            width: tempCanvas.width / 2,
            height: tempCanvas.height / 2
        };
    }
    
    showNotification('Signature créée ! Cliquez sur le PDF pour la placer', 'success');
}

// Placement de signature
function placeSignature(event) {
    if (!preparedSignature || !pdfDoc) return;
    
    const rect = pdfCanvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    
    const scale = parseInt(document.getElementById("sigScale").value) / 100;
    const rotation = parseInt(document.getElementById("sigRotate").value);
    
    const signature = {
        id: Date.now() + Math.random(),
        page: pageNum,
        x: x,
        y: y,
        width: preparedSignature.width * scale,
        height: preparedSignature.height * scale,
        rotation: rotation,
        dataURL: preparedSignature.dataURL,
        type: preparedSignature.type
    };
    
    // Sauvegarder l'état
    saveSignatureState();
    
    signatures.push(signature);
    preparedSignature = null;
    
    renderSignatures();
    updateSignatureCount();
    showNotification('Signature placée', 'success');
}

// Rendu des signatures
function renderSignatures() {
    layer.innerHTML = '';
    
    const rect = pdfCanvas.getBoundingClientRect();
    const currentSignatures = signatures.filter(sig => sig.page === pageNum);
    
    currentSignatures.forEach(signature => {
        const el = document.createElement('div');
        el.className = 'signature';
        if (signature === selectedSignature) {
            el.classList.add('selected');
        }
        
        // Position
        const left = signature.x * rect.width - signature.width / 2;
        const top = signature.y * rect.height - signature.height / 2;
        
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.style.width = `${signature.width}px`;
        el.style.height = `${signature.height}px`;
        el.style.transform = `rotate(${signature.rotation}deg)`;
        
        // Image
        const img = document.createElement('img');
        img.src = signature.dataURL;
        img.draggable = false;
        el.appendChild(img);
        
        // Poignées de redimensionnement
        ['tl', 'tr', 'bl', 'br'].forEach(pos => {
            const handle = document.createElement('div');
            handle.className = `handle ${pos}`;
            setupResizeHandle(handle, signature, pos);
            el.appendChild(handle);
        });
        
        // Événements
        setupDragEvents(el, signature);
        el.addEventListener('click', (e) => {
            e.stopPropagation();
            selectSignature(signature);
        });
        
        layer.appendChild(el);
    });
}

// Sélection de signature
function selectSignature(signature) {
    selectedSignature = signature;
    renderSignatures();
}

// Glisser-déposer
function setupDragEvents(element, signature) {
    let startX, startY, startSigX, startSigY;
    
    element.addEventListener('pointerdown', (e) => {
        if (e.target.classList.contains('handle')) return;
        
        e.preventDefault();
        startX = e.clientX;
        startY = e.clientY;
        startSigX = signature.x;
        startSigY = signature.y;
        
        const onPointerMove = (moveEvent) => {
            const rect = pdfCanvas.getBoundingClientRect();
            const deltaX = (moveEvent.clientX - startX) / rect.width;
            const deltaY = (moveEvent.clientY - startY) / rect.height;
            
            signature.x = startSigX + deltaX;
            signature.y = startSigY + deltaY;
            
            renderSignatures();
        };
        
        const onPointerUp = () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', onPointerUp);
            saveSignatureState();
        };
        
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
    });
}

// Redimensionnement
function setupResizeHandle(handle, signature, position) {
    handle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        const startX = e.clientX;
        const startY = e.clientY;
        const startWidth = signature.width;
        const startHeight = signature.height;
        const startXPos = signature.x;
        const startYPos = signature.y;
        
        const onPointerMove = (moveEvent) => {
            const rect = pdfCanvas.getBoundingClientRect();
            const deltaX = (moveEvent.clientX - startX) / rect.width;
            const deltaY = (moveEvent.clientY - startY) / rect.height;
            
            let scale = 1;
            if (position.includes('r')) scale += deltaX;
            if (position.includes('l')) scale -= deltaX;
            if (position.includes('b')) scale += deltaY;
            if (position.includes('t')) scale -= deltaY;
            
            scale = Math.max(0.1, scale);
            
            signature.width = Math.max(20, startWidth * scale);
            signature.height = Math.max(20, startHeight * scale);
            
            // Ajuster la position pour les poignées de gauche/haut
            if (position.includes('l')) {
                signature.x = startXPos + (startWidth * (1 - scale) / 2) / rect.width;
            }
            if (position.includes('t')) {
                signature.y = startYPos + (startHeight * (1 - scale) / 2) / rect.height;
            }
            
            renderSignatures();
        };
        
        const onPointerUp = () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', onPointerUp);
            saveSignatureState();
        };
        
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
    });
}

// Export PDF
async function exportPdf() {
    if (!pdfDoc || signatures.length === 0) return;
    
    showLoading(true);
    
    try {
        const pdfDocLib = await PDFLib.PDFDocument.load(pdfBytes);
        const pages = pdfDocLib.getPages();
        const imageCache = {};
        
        for (const signature of signatures) {
            if (signature.page > pages.length) continue;
            
            const page = pages[signature.page - 1];
            const { width: pageWidth, height: pageHeight } = page.getSize();
            
            // Coordonnées PDF (origine en bas à gauche)
            const x = signature.x * pageWidth - signature.width / 2;
            const y = pageHeight - (signature.y * pageHeight) - signature.height / 2;
            
            // Charger l'image
            if (!imageCache[signature.dataURL]) {
                const response = await fetch(signature.dataURL);
                const imageBytes = await response.arrayBuffer();
                imageCache[signature.dataURL] = await pdfDocLib.embedPng(imageBytes);
            }
            
            const image = imageCache[signature.dataURL];
            
            // Dessiner l'image
            page.drawImage(image, {
                x: x,
                y: y,
                width: signature.width,
                height: signature.height,
                rotate: PDFLib.degrees(signature.rotation)
            });
        }
        
        // Télécharger
        const modifiedPdfBytes = await pdfDocLib.save();
        const blob = new Blob([modifiedPdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `document_signe_${Date.now()}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showNotification('PDF exporté avec succès', 'success');
    } catch (error) {
        showNotification('Erreur lors de l\'export', 'error');
        console.error(error);
    } finally {
        showLoading(false);
    }
}

// Gestion des raccourcis clavier
function handleKeydown(event) {
    if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;
    
    switch (event.key) {
        case 'Delete':
        case 'Backspace':
            if (selectedSignature) {
                deleteSignature(selectedSignature);
            }
            break;
            
        case 'd':
        case 'D':
            if (event.ctrlKey || event.metaKey) {
                duplicateSignature(selectedSignature);
                event.preventDefault();
            }
            break;
            
        case 'z':
        case 'Z':
            if (event.ctrlKey || event.metaKey) {
                if (event.shiftKey) {
                    redoSignature();
                } else {
                    undoSignature();
                }
                event.preventDefault();
            }
            break;
    }
}

// Gestion undo/redo signatures
function saveSignatureState() {
    const state = JSON.parse(JSON.stringify(signatures));
    
    if (historyIndex < signatureHistory.length - 1) {
        signatureHistory = signatureHistory.slice(0, historyIndex + 1);
    }
    
    signatureHistory.push(state);
    historyIndex = signatureHistory.length - 1;
}

function undoSignature() {
    if (historyIndex > 0) {
        historyIndex--;
        signatures = JSON.parse(JSON.stringify(signatureHistory[historyIndex]));
        renderSignatures();
        updateSignatureCount();
    }
}

function redoSignature() {
    if (historyIndex < signatureHistory.length - 1) {
        historyIndex++;
        signatures = JSON.parse(JSON.stringify(signatureHistory[historyIndex]));
        renderSignatures();
        updateSignatureCount();
    }
}

// Opérations sur les signatures
function deleteSignature(signature) {
    signatures = signatures.filter(s => s !== signature);
    selectedSignature = null;
    saveSignatureState();
    renderSignatures();
    updateSignatureCount();
    showNotification('Signature supprimée', 'success');
}

function duplicateSignature(signature) {
    if (!signature) return;
    
    const duplicate = {
        ...signature,
        id: Date.now() + Math.random(),
        x: signature.x + 0.02,
        y: signature.y + 0.02
    };
    
    signatures.push(duplicate);
    saveSignatureState();
    renderSignatures();
    updateSignatureCount();
    showNotification('Signature dupliquée', 'success');
}

// Mise à jour UI
function updateUI() {
    updateScaleValue();
    updateRotateValue();
    updateDrawSize();
    updateTextPreview();
    updateSignatureCount();
}

function updateScaleValue() {
    const scale = document.getElementById("sigScale").value;
    document.getElementById("scaleValue").textContent = `${scale}%`;
}

function updateRotateValue() {
    const rotate = document.getElementById("sigRotate").value;
    document.getElementById("rotateValue").textContent = `${rotate}°`;
}

function updateSignatureCount() {
    const count = signatures.length;
    const countElement = document.getElementById("sigCount");
    if (countElement) {
        countElement.textContent = count;
    }
    document.getElementById("downloadPdf").disabled = count === 0;
}

// Drag and drop
function setupDragAndDrop() {
    const dropZone = document.getElementById('dropZone');
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        pdfCanvas.addEventListener(eventName, preventDefaults, false);
    });
    
    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }
    
    ['dragenter', 'dragover'].forEach(eventName => {
        pdfCanvas.addEventListener(eventName, () => {
            dropZone.classList.add('show');
        }, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        pdfCanvas.addEventListener(eventName, () => {
            dropZone.classList.remove('show');
        }, false);
    });
    
    pdfCanvas.addEventListener('drop', handleDrop, false);
    
    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        
        if (files.length > 0 && files[0].type === 'application/pdf') {
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(files[0]);
            document.getElementById("pdfInput").files = dataTransfer.files;
            document.getElementById("pdfInput").dispatchEvent(new Event('change'));
        }
    }
}

// Sauvegarde/chargement de projet
function saveProject() {
    if (signatures.length === 0) {
        showNotification('Aucune signature à sauvegarder', 'warning');
        return;
    }
    
    const project = {
        signatures: signatures,
        version: '1.0',
        date: new Date().toISOString()
    };
    
    const dataStr = JSON.stringify(project, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `nexuspdf_project_${Date.now()}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    showNotification('Projet sauvegardé', 'success');
}

// Fonctions utilitaires
function showNotification(message, type = 'info') {
    // Supprimer les notifications existantes
    document.querySelectorAll('.notification').forEach(n => n.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    // Afficher
    setTimeout(() => notification.classList.add('show'), 10);
    
    // Cacher après 3 secondes
    setTimeout(() => {
        notification.classList.remove('show');
        notification.classList.add('hide');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function showLoading(show) {
    let loader = document.querySelector('.loading-overlay');
    
    if (show) {
        if (!loader) {
            loader = document.createElement('div');
            loader.className = 'loading-overlay';
            loader.innerHTML = '<div class="loading-spinner"></div>';
            document.body.appendChild(loader);
        }
        loader.classList.add('active');
    } else {
        if (loader) {
            loader.classList.remove('active');
        }
    }
}

// Créer un élément de compteur de signatures
function createSignatureCounter() {
    const counter = document.createElement('div');
    counter.className = 'signature-count';
    counter.innerHTML = `
        <i class="fas fa-signature"></i>
        <span id="sigCount">0</span> signature(s)
    `;
    document.querySelector('.viewer').appendChild(counter);
}

// Initialisation finale
window.addEventListener('load', () => {
    createSignatureCounter();
    updateSignatureCount();
});